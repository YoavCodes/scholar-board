// Uses an isolated, disposable service name. Never reads application secrets.
import { strict as assert } from 'node:assert'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { keyStore } from '../src/desktop/secrets'

const root = mkdtempSync(join(tmpdir(), 'scholar-keychain-'))
try {
  const keys = keyStore(root)
  const value = crypto.randomUUID()
  await Promise.all([keys.update({ canvasToken: value }), keys.update({ deepseekKey: value })])
  assert.equal(await keyStore(root).getKey('deepseek'), value)
  assert.equal((await keyStore(root).getCanvas()).token, value)
  await keys.update({ deepseekKey: null, canvasToken: null })
  assert.equal(await keyStore(root).getKey('deepseek'), '')
  console.log('Keychain round trip passed')
} finally {
  await keyStore(root).update({ deepseekKey: null, canvasToken: null })
  rmSync(root, { recursive: true, force: true })
}
