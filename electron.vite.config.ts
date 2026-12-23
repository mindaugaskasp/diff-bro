import { defineConfig } from 'electron-vite'
import vue from '@vitejs/plugin-vue'
import { resolve } from 'node:path'

// Bundles land in build/ (electron-vite's default would be out/).
export default defineConfig({
  // Each entry is still bundled as index.js: package.json's main and the
  // window's preload path name it. xlsxWorker.js is the worker thread main
  // starts to read a workbook (src/App/MainProcess/Spreadsheet/workbookSheets.ts).
  main: {
    build: {
      outDir: 'build/main',
      rollupOptions: {
        input: {
          index: resolve('src/App/MainProcess/main.ts'),
          xlsxWorker: resolve('src/App/MainProcess/Spreadsheet/xlsxWorker.ts')
        }
      }
    }
  },
  preload: {
    // A sandboxed preload cannot require a package, so Zod is bundled into it.
    build: {
      externalizeDeps: { exclude: ['zod'] },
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
      minify: 'esbuild',
      // Kept beside the build to read a stack against; electron-builder.yml leaves them out.
      sourcemap: 'hidden',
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
