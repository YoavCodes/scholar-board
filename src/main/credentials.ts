// Services accept either a synchronous Electron backend or the asynchronous OS keychain.
type MaybeAsync<T> = T | Promise<T>
interface Credentials {
  getKey(provider: 'deepseek' | 'zhipu'): MaybeAsync<string>
  getCanvas(): MaybeAsync<{ url: string, token: string }>
}

let credentials: Credentials
export function useCredentials(provider: Credentials): void {
  credentials = provider
}
export const getKey = (provider: 'deepseek' | 'zhipu') => credentials.getKey(provider)
export const getCanvas = () => credentials.getCanvas()
