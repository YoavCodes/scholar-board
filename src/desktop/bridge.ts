import { Electroview } from 'electrobun/view'
import type { ScholarApi } from '../shared/types'
import type { Desktop } from './protocol'

function listeners<T extends unknown[]>() {
  const handlers = new Set<(...args: T) => void>()
  return {
    on(cb: (...args: T) => void) {
      handlers.add(cb)
      return () => { handlers.delete(cb) }
    },
    emit(...args: T) { handlers.forEach(cb => cb(...args)) }
  }
}
const delta = listeners<[string, string]>()
const command = listeners<[string]>()
const fullscreen = listeners<[boolean]>()
const rpc = Electroview.defineRPC<Desktop>({
  maxRequestTime: 180000,
  handlers: {
    requests: {},
    messages: {
      delta: ({ id, text }) => delta.emit(id, text),
      menu: command.emit,
      fullscreen: fullscreen.emit
    }
  }
})
new Electroview({ rpc })

function encode(data: Uint8Array) {
  let binary = ''
  for (let i = 0; i < data.length; i += 8192) binary += String.fromCharCode(...data.subarray(i, i + 8192))
  return btoa(binary)
}
const platform = /Mac/.test(navigator.platform) ? 'darwin' : /Win/.test(navigator.platform) ? 'win32' : 'linux'
const api: ScholarApi = {
  backup: { save: text => rpc.request.backup([text]) },
  app: {
    platform,
    info: () => rpc.request.info([]),
    setTitleBarTheme: ({ theme }) => { document.documentElement.style.colorScheme = theme === 'system' ? 'light dark' : (theme ?? 'normal') },
    setLocale: locale => rpc.send.locale(locale),
    openExternal: url => rpc.send.external(url),
    onCommand: command.on,
    onFullscreen: fullscreen.on
  },
  image: {
    async toJpeg(bytes, ext) {
      const result = await rpc.request.jpeg({ data: encode(bytes), ext })
      return result ? Uint8Array.from(atob(result), c => c.charCodeAt(0)) : null
    }
  },
  secrets: { status: () => rpc.request.status([]), set: patch => rpc.request.update([patch]) },
  canvas: { test: (url, token) => rpc.request.test([url, token]), sync: () => rpc.request.sync([]) },
  ai: {
    chat: req => rpc.request.chat([req]),
    stream: (id, req) => rpc.request.stream([id, req]),
    vision: (id, req) => rpc.request.vision([id, req]),
    ocr: file => rpc.request.ocr([file]),
    cancel: id => rpc.send.cancel(id),
    onDelta: delta.on
  },
  // Notes already persist in IndexedDB. Keep images in the same transaction as their document.
  assets: {
    async save(data, ext) {
      const format = ext.toLowerCase()
      const mime = format === 'jpg' ? 'jpeg' : format
      if (!/^(png|jpeg|webp|gif|avif|bmp|heic|heif)$/.test(mime)) throw new Error('Unsupported image type')
      return 'data:image/' + mime + ';base64,' + encode(data)
    }
  }
}
Object.assign(window, { api })
document.addEventListener('click', event => {
  const link = (event.target as Element)?.closest?.('a')
  if (link && /^https?:/i.test(link.href)) {
    event.preventDefault()
    api.app.openExternal(link.href)
  }
}, true)
