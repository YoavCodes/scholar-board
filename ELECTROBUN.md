# Scholar Board on Electrobun

Use Node 24, npm, Bun and Hutch. The default build runs Vite and Electrobun 2.0.8 with the system WebView. Extract the release tar.zst in artifacts and launch bin/launcher, or use the development build with npm start.

```sh
npm ci
npm test
npm run test:desktop
npm run typecheck
npm run build
npm start
```

The native bridge implements ScholarApi using typed RPC, including streaming, cancellation, Canvas sync, HEIC conversion on macOS, external links and menu messages. Both targets use the same React components and Dexie schema. Images in Electrobun notes use data URLs. API tokens use Bun.secrets and require an unlocked OS keychain. Only presence flags and the Canvas URL go to settings.json. The Electrobun build uses user-supplied keys. Contest builds with embedded keys still target Electron.

## Move an existing Electron profile

1. Keep a backup of the existing profile and its assets. Run the Electron target **from this branch** with the original profile selected. The earlier upstream app lacks the export command. Confirm that the expected courses and notes are visible.
2. Choose **Settings → Export data** and select a private directory. The JSON includes all study tables and embeds locally stored note images. It is unencrypted. Protect it like the original profile. Missing local images cause export to fail.
3. On first launch of Electrobun, choose **Import a trusted Scholar Board backup**. Import checks the format, table set, record keys and completed onboarding flag. It writes a single IndexedDB transaction into an empty profile. Existing profiles cannot be merged or overwritten.
4. Check the restored courses, tasks, notes and images before retiring the old profile. Reconnect Canvas and enter API keys again. Credentials and local appearance preferences stay outside the export.

Backups are assembled in memory. Test very large photo collections separately. Only import files you created and trust.

## Verification

`npm run electron:build` and `npm run smoke` exercise the Electron target with Playwright. The Bun tests use an in-memory keychain, mocked Canvas pages and a split UTF-8 stream. Run `bun scripts/keychain-smoke.ts` with a working keyring to test disposable credentials in a unique namespace.

For the packaged Linux ARM64 migration check, install Xvfb, xauth, xdotool and Python 3. Use an English GTK desktop, default scaling and a dedicated virtual display without a window manager. The test clicks the actual import, settings and export controls. It compares each row of the restored database with the Electron demo export. The only stub is the directory choice during creation of the Electron fixture.

```sh
npm run electron:build
fixture=$(xvfb-run -a node scripts/export-fixture.mjs)
npm run build
mkdir -p desktop-build/unpacked
tar --zstd -xf artifacts/stable-linux-arm64-*.tar.zst -C desktop-build/unpacked
xvfb-run -a -s '-screen 0 1600x1000x24' python3 scripts/smoke-migration.py desktop-build/unpacked/ScholarBoard/bin/launcher "$fixture"
```

Linux ARM64 was exercised locally. Live Canvas and AI providers, signed installers, macOS window controls and HEIC conversion, Windows and very large archives require separate verification. The upstream packaging commands remain available for Electron.
