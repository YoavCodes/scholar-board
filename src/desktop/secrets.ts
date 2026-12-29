import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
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
  async function update(patch: SecretsPatch) {
    mkdirSync(root, { recursive: true })
    const next = { ...settings }
    if (patch.canvasUrl !== undefined) {
      next.canvasUrl = patch.canvasUrl.trim().replace(/\/+$/, '')
      if (next.canvasUrl && new URL(next.canvasUrl).protocol !== 'https:') throw new Error('Canvas requires HTTPS')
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
    writeFileSync(file, JSON.stringify(next), { mode: 0o600 })
    settings = next
    return status()
  }
  return {
    status, update,
    getKey: (provider: 'deepseek' | 'zhipu') => read(provider === 'deepseek' ? 'deepseekKey' : 'zhipuKey'),
    getCanvas: async () => ({ url: status().canvasUrl, token: await read('canvasToken') })
  }
}
