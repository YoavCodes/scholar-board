// Export a fresh Electron demo profile through the real settings screen.
// This only intercepts the directory picker. Build with npm run electron:build first.
import { _electron as electron } from 'playwright-core'
import electronPath from 'electron'
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'

const dir = await mkdtemp(join(tmpdir(), 'scholar-demo-'))
const profile = join(dir, 'profile')
const app = await electron.launch({ executablePath: electronPath, args: ['.'], env: { ...process.env, SB_USER_DATA: profile } })
try {
  await app.evaluate(({ dialog }, path) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [path] })
  }, dir)
  const page = await app.firstWindow()
  await page.evaluate(() => localStorage.setItem('sb.locale', 'en'))
  await page.reload()
  await page.getByText('Try with demo data').click()
  await page.locator('#main-scroll').waitFor()
  await page.getByText('Settings', { exact: true }).first().click()
  await page.getByRole('button', { name: 'Export data', exact: true }).click()
  await page.getByText(/Scholar-Board-.*\.json/).first().waitFor({ timeout: 8000 })
  const files = (await readdir(dir)).filter(file => file.endsWith('.json'))
  assert.equal(files.length, 1)
  const path = join(dir, files[0])
  const backup = JSON.parse(await readFile(path, 'utf8'))
  assert.equal(backup.format, 'scholar-board/1')
  assert(backup.tables.courses.length && backup.tables.tasks.length)
  console.log(path)
} finally {
  await app.close()
  await rm(profile, { recursive: true, force: true })
}
