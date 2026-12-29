import { version } from './package.json'

export default {
  app: { name: 'ScholarBoard', identifier: 'cn.qiule.scholarboard', version },
  runtime: { rpcTransport: 'native' },
  release: { updateAuthority: 'none' },
  build: {
    buildFolder: 'desktop-build',
    mainProcess: 'bun',
    bun: { entrypoint: 'src/desktop/index.ts' },
    copy: { 'out/desktop': 'views/app' },
    linux: { bundleCEF: false, icon: 'resources/icon.png' },
    mac: { bundleCEF: false },
    win: { bundleCEF: false },
  },
}
