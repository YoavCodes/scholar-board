import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import { electrobunViteAliases } from './.hutch/devkit/api/config/electrobun-vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
export default defineConfig({
  root: 'src/renderer',
  base: './',
  resolve: {
    alias: [
      ...electrobunViteAliases(resolve('.hutch/devkit')),
      { find: '@shared', replacement: resolve('src/shared') },
      { find: '@renderer', replacement: resolve('src/renderer/src') },
      { find: '@', replacement: resolve('src/renderer/src') },
      { find: 'hos-font', replacement: resolve('node_modules/harmonyos-sans-sc-webfont-splitted/dist') },
    ],
  },
  plugins: [
    react(), tailwindcss(),
    {
      name: 'native-bridge',
      enforce: 'pre',
      transform(code, id) {
        if (/\/renderer\/src\/main\.tsx?$/.test(id))
          return "import '../../desktop/bridge'\n" + code
      },
    },
  ],
  build: { outDir: '../../out/desktop', emptyOutDir: true, target: 'es2022' },
})
