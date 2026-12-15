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
      rollupOptions: { input: { index: resolve('src/App/MainProcess/main.ts') } }
    }
  },
  preload: {
    // A sandboxed preload cannot require a package, so Zod is bundled into it.
    plugins: [externalizeDepsPlugin({ exclude: ['zod'] })],
    build: {
      outDir: 'build/preload',
      rollupOptions: { input: { index: resolve('src/App/WindowApi/index.ts') } }
    }
  },
  renderer: {
    // The pages sit beside their entries, so each is served and built under its own name.
    root: resolve('src/App/RendererProcess'),
    plugins: [vue()],
    build: {
      outDir: 'build/renderer',
      // Two renderer entries: the main app and the floating quick look-up
      // launcher (its own hardened BrowserWindow — see src/App/MainProcess/QuickLook/buildLauncher.ts).
      rollupOptions: {
        input: {
          index: resolve('src/App/RendererProcess/index.html'),
          quicklook: resolve('src/App/RendererProcess/quicklook.html')
        }
      }
    }
  }
})
