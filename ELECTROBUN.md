# Scholar Board on Electrobun

Use Node 24, npm, Bun and Hutch. The default build runs Vite and uses Electrobun 2.0.8 with the system WebView. Extract the release tar.zst in artifacts and launch bin/launcher, or run the dev build with npm start.

```sh
npm ci
npm test
npm run test:desktop
npm run typecheck
npm run build
npm start
```

The native bridge implements ScholarApi using typed RPC, including streaming, cancellation, Canvas sync, HEIC conversion on macOS, external links and menu messages. The existing app screens use the same React components and Dexie database code. New profiles are separate from Electron. Images live as data URLs in the corresponding note. There is no migration for existing sb-asset URLs or Electron credentials. API tokens use Bun.secrets and require a working OS keychain. Only presence flags and the Canvas URL go to settings.json. The port uses user-supplied keys and leaves the embedded-key contest configuration with the original Electron target.

The original `npm run electron:build` and `npm run smoke` use Electron and Playwright. The Bun service tests exercise the new credential adapter with a test keychain and check offline behavior. To verify the native build with no accounts, use a fresh profile, load demo data, move between pages with Ctrl+1 through Ctrl+5, and open the command palette with Ctrl+K. OS chrome and macOS menus differ from Electron. Linux ARM64 was exercised locally. Live Canvas, AI providers and other platforms need separate validation.
