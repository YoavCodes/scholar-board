import { expect, test } from 'bun:test'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chat } from '../main/ai'
import { sync } from '../main/canvas'
import { useCredentials } from '../main/credentials'
import { keyStore } from './secrets'

function fixture() {
  const dir = mkdtempSync(join(tmpdir(), 'scholar-test-'))
  const store = new Map<string, string>()
  const fake = {
    async get({ name }: { name: string }) { return store.get(name) ?? null },
    async set({ name, value }: { name: string, value: string }) { store.set(name, value) },
    async delete({ name }: { name: string }) { return store.delete(name) }
  }
  const load = () => keyStore(dir, fake as typeof Bun.secrets)
  return { dir, load, dispose: () => rmSync(dir, { recursive: true }) }
}

test('settings survive restart without serializing keys', async () => {
  const f = fixture()
  try {
    await f.load().update({ canvasToken: 'token-1', deepseekKey: 'key-1', zhipuKey: 'key-2' })
    const meta = readFileSync(join(f.dir, 'settings.json'), 'utf8')
    expect(meta).not.toMatch(/key-1|key-2|token-1/)
    const restored = f.load()
    expect(await restored.getKey('deepseek')).toBe('key-1')
    expect(await restored.getKey('zhipu')).toBe('key-2')
    expect((await restored.getCanvas()).token).toBe('token-1')
    await restored.update({ canvasUrl: 'https://example.org/', zhipuKey: null })
    expect(await restored.getCanvas()).toEqual({ url: 'https://example.org', token: '' })
    expect(restored.status().zhipu).toBe('none')
    expect(restored.status().deepseek).toBe('user')
  } finally { f.dispose() }
})

test('without credentials no external AI or Canvas calls are needed', async () => {
  const f = fixture()
  try {
    useCredentials(f.load())
    expect(await sync()).toMatchObject({ ok: false, error: 'not_configured' })
    expect(await chat({ messages: [] })).toMatchObject({ ok: false, error: 'no_key' })
  } finally { f.dispose() }
})

test('rejects insecure or credential-bearing Canvas URLs before saving', async () => {
  const f = fixture()
  try {
    const keys = f.load()
    for (const canvasUrl of ['http://example.org', 'https://user:pass@example.org', 'https://example.org/?token=value']) {
      await expect(keys.update({ canvasUrl, canvasToken: 'value' })).rejects.toThrow('HTTPS')
    }
    expect(keys.status().hasCanvasToken).toBe(false)
    await keys.update({ canvasUrl: 'https://example.org', canvasToken: 'valid' })
    expect((await keys.getCanvas()).token).toBe('valid')
  } finally { f.dispose() }
})
