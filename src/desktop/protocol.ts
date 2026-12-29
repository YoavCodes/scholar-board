import type { ScholarApi } from '../shared/types'

type Call<F extends (...args: any[]) => Promise<unknown>> = {
  params: Parameters<F>
  response: Awaited<ReturnType<F>>
}
export type Desktop = {
  bun: {
    requests: {
      backup: Call<ScholarApi['backup']['save']>
      info: Call<ScholarApi['app']['info']>
      jpeg: { params: { data: string, ext: string }, response: string | null }
      status: Call<ScholarApi['secrets']['status']>
      update: Call<ScholarApi['secrets']['set']>
      test: Call<ScholarApi['canvas']['test']>
      sync: Call<ScholarApi['canvas']['sync']>
      chat: Call<ScholarApi['ai']['chat']>
      stream: Call<ScholarApi['ai']['stream']>
      vision: Call<ScholarApi['ai']['vision']>
      ocr: Call<ScholarApi['ai']['ocr']>
    }
    messages: { external: string, cancel: string, locale: string }
  }
  webview: {
    requests: {}
    messages: { delta: { id: string, text: string }, menu: string, fullscreen: boolean }
  }
}
