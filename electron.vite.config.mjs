import { defineConfig, externalizeDepsPlugin } from 'electron-vite'
import vue from '@vitejs/plugin-vue'
import { resolve } from 'path'

// Bundles land in build/ (electron-vite's default would be out/).
export default defineConfig({
  // Each entry is still bundled as index.js: package.json's main and the
  // window's preload path name it.
  main: {
    plugins: [externalizeDepsPlugin()],
    build: {
      outDir: 'build/main',
      rollupOptions: { input: { index: resolve('src/App/Main/main.ts') } }
    }
  },
  preload: {
    // A sandboxed preload cannot require a package, so Zod is bundled into it.
    plugins: [externalizeDepsPlugin({ exclude: ['zod'] })],
    build: {
      outDir: 'build/preload',
      rollupOptions: { input: { index: resolve('src/App/Preload/index.ts') } }
    }
  },
  renderer: {
    resolve: {
      alias: [
        { find: '@', replacement: resolve('src/renderer/src') },
        // The pages sit at the renderer root, which is still src/renderer, and their typed
        // entries in src/App: a page names one as /App/…, in dev and in the build alike.
        { find: /^\/App\//, replacement: `${resolve('src/App')}/` }
      ]
    },
    plugins: [vue()],
    build: {
      outDir: 'build/renderer',
      // Two renderer entries: the main app and the floating quick look-up
      // launcher (its own hardened BrowserWindow — see src/App/Main/buildLauncher.ts).
      rollupOptions: {
        input: {
          index: resolve('src/renderer/index.html'),
          quicklook: resolve('src/renderer/quicklook.html')
        }
      }
    }
  }
})
