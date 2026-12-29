import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import type { SecretsPatch, SecretsStatus } from '../shared/types'

const defaultUrl = 'https://canvas.sna.edu.cn'
type Key = 'deepseekKey' | 'zhipuKey' | 'canvasToken'
type Settings = { canvasUrl?: string } & Partial<Record<Key, true>>

// Only presence flags and the Canvas URL live in JSON. Secrets never leave native code.
export function keyStore(root: string, keyring = Bun.secrets) {
  const service = 'cn.qiule.scholarboard.' + createHash('sha256').update(root).digest('hex').slice(0, 16)
  const file = join(root, 'settings.json')
  let settings: Settings = {}
  try {
    settings = JSON.parse(readFileSync(file, 'utf8'))
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
  }

  async function read(name: Key) {
    if (!settings[name]) return ''
    return (await keyring.get({ service, name })) ?? ''
  }
  function status(): SecretsStatus {
    return {
      canvasUrl: settings.canvasUrl || defaultUrl,
      hasCanvasToken: !!settings.canvasToken,
      deepseek: settings.deepseekKey ? 'user' : 'none',
      zhipu: settings.zhipuKey ? 'user' : 'none'
    }
  }
  async function apply(patch: SecretsPatch) {
    mkdirSync(root, { recursive: true })
    const next = { ...settings }
    if (patch.canvasUrl !== undefined) {
      next.canvasUrl = patch.canvasUrl.trim().replace(/\/+$/, '')
      if (next.canvasUrl) {
        const url = new URL(next.canvasUrl)
        if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash)
          throw new Error('Use an HTTPS Canvas URL without login details, queries or fragments')
      }
      if (next.canvasUrl !== status().canvasUrl && !patch.canvasToken && settings.canvasToken)
        patch = { ...patch, canvasToken: null }
    }
    for (const name of ['deepseekKey', 'zhipuKey', 'canvasToken'] as const) {
      if (patch[name] === undefined) continue
      const value = patch[name]?.trim()
      if (value) {
        await keyring.set({ service, name, value })
        next[name] = true
      } else {
        if (next[name]) await keyring.delete({ service, name })
        delete next[name]
      }
    }
    const temp = file + '.' + process.pid + '.tmp'
    writeFileSync(temp, JSON.stringify(next), { mode: 0o600 })
    renameSync(temp, file)
    settings = next
    return status()
  }
  let pending = Promise.resolve()
  function update(patch: SecretsPatch) {
    const result = pending.then(() => apply(patch))
    pending = result.then(() => undefined, () => undefined)
    return result
  }
  return {
    status, update,
    getKey: (provider: 'deepseek' | 'zhipu') => read(provider === 'deepseek' ? 'deepseekKey' : 'zhipuKey'),
    getCanvas: async () => ({ url: status().canvasUrl, token: await read('canvasToken') })
  }
}
