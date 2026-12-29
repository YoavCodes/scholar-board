import { ApplicationMenu, BrowserView, BrowserWindow, Utils } from 'electrobun/main'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { version } from '../../package.json'
import * as ai from '../main/ai'
import * as canvas from '../main/canvas'
import { useCredentials } from '../main/credentials'
import type { Desktop } from './protocol'
import { writeBackup } from '../main/backup'
import { keyStore } from './secrets'

const keys = keyStore(process.env.SB_USER_DATA || Utils.paths.userData)
useCredentials(keys)
const mac = process.platform === 'darwin'

async function jpeg({ data, ext }: { data: string, ext: string }) {
  if (!mac || !/^hei[cf]$/i.test(ext)) return null
  const dir = await mkdtemp(join(tmpdir(), 'scholar-'))
  try {
    const src = join(dir, 'photo.' + ext)
    const dst = join(dir, 'photo.jpg')
    await writeFile(src, Buffer.from(data, 'base64'))
    await promisify(execFile)('/usr/bin/sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '92', src, '--out', dst], { timeout: 30000 })
    return await readFile(dst, 'base64')
  } catch {
    return null
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

const rpc = BrowserView.defineRPC<Desktop>({
  maxRequestTime: 180000,
  handlers: {
    requests: {
      backup: async ([text]) => {
        const [directory] = await Utils.openFileDialog({
          canChooseFiles: false, canChooseDirectory: true, allowsMultipleSelection: false
        })
        return directory ? writeBackup(directory, text) : null
      },
      info: () => ({ version, locale: Intl.DateTimeFormat().resolvedOptions().locale, contestBuild: false }),
      jpeg,
      status: keys.status,
      update: ([patch]) => keys.update(patch),
      test: ([url, token]) => canvas.test(url, token),
      sync: () => canvas.sync(),
      chat: ([req]) => ai.chat(req),
      stream: ([id, req]) => ai.stream(id, req, text => rpc.send.delta({ id, text })),
      vision: ([id, req]) => ai.vision(id, req, text => rpc.send.delta({ id, text })),
      ocr: ([file]) => ai.ocr(file)
    },
    messages: {
      cancel: ai.cancel,
      external: url => { if (/^https?:\/\//i.test(url)) Utils.openExternal(url) },
      locale: locale => { if (mac) menu(locale.startsWith('zh')) }
    }
  }
})
function menu(zh: boolean) {
  ApplicationMenu.setApplicationMenu([
    { label: 'Scholar Board', submenu: [
      { role: 'about' }, { type: 'divider' },
      { label: zh ? '设置…' : 'Settings…', accelerator: 'Cmd+,', action: 'settings' },
      { role: 'hide' }, { role: 'hideOthers' }, { role: 'showAll' }, { role: 'quit' }
    ] },
    { label: zh ? '编辑' : 'Edit', submenu: [
      { role: 'undo' }, { role: 'redo' }, { type: 'divider' },
      { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'pasteAndMatchStyle' }, { role: 'selectAll' }
    ] },
    { label: zh ? '窗口' : 'Window', submenu: [
      { role: 'minimize' }, { role: 'zoom' }, { role: 'toggleFullScreen' }, { role: 'close' }
    ] }
  ])
}
if (mac) {
  menu(false)
  ApplicationMenu.on('application-menu-clicked', event => {
    const action = (event as { data: { action: string } }).data.action
    if (action === 'settings') rpc.send.menu(action)
  })
}
const win = new BrowserWindow({
  title: 'Scholar Board',
  frame: { x: 90, y: 55, width: 1360, height: 860 },
  titleBarStyle: mac ? 'hiddenInset' : 'default',
  url: 'views://app/index.html',
  navigationRules: JSON.stringify(['^*', 'views://app/*']),
  rpc
})
if (mac) win.on('resize', () => rpc.send.fullscreen(win.isFullScreen()))
