import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  resolve: {
    // Monaco's workers and grammars are bundler-only imports; a test is handed a stand-in.
    alias: [
      {
        find: /^monaco-editor\/.*\/(\w+)\.worker\?worker$/,
        replacement: `${new URL('tests/MonacoWorkerStub.ts', import.meta.url).pathname}?worker=$1`
      },
      {
        find: /^monaco-editor\/languages\/definitions\/.+$/,
        replacement: new URL('tests/monacoGrammarStub.ts', import.meta.url).pathname
      },
      {
        find: 'monaco-editor',
        replacement: new URL('tests/stubs/monacoEditor.ts', import.meta.url).pathname
      }
    ]
  },
  test: {
    // jsdom gives the store tests localStorage/document; the crypto tests
    // only need Node and run fine under it too.
    environment: 'jsdom',
    // localStorage needs a non-opaque origin in jsdom
    environmentOptions: { jsdom: { url: 'http://localhost/' } },
    setupFiles: ['tests/setup.ts', 'tests/legacyVaultBridge.ts'],
    // MUTATE_SUITE narrows a mutation run to one suite (stryker.config.mjs).
    include: process.env.MUTATE_SUITE
      ? [`${process.env.MUTATE_SUITE}/**/*.test.ts`]
      : ['tests/**/*.test.ts'],
    // A HANG detector, not a performance budget — which is why it is generous.
    // The Windows runner is roughly 7x slower than a dev machine on these
    // jsdom-heavy tests, and ~40 of them sit over 300ms locally (the slowest at
    // ~1s), so vitest's 5s default put about eight of them over the line at
    // once. Which one tripped was luck; v0.4.11 lost a release build to it.
    // Raise this rather than sprinkling per-test timeouts: the number is about
    // the slowest PLATFORM, not about any one test.
    testTimeout: 20_000,
    coverage: {
      provider: 'v8',
      reporter: ['text-summary', 'text'],
      // A ratchet: raise a floor when coverage rises, never lower one to make a
      // red run green. Vitest checks each glob on its own files and the global
      // floor on every file, so there is no global floor to drag a glob down.
      thresholds: {
        'src/**/*.ts': { statements: 97, branches: 96, functions: 96, lines: 97 },
        'src/**/*.vue': { statements: 12, branches: 1, functions: 0, lines: 13 },
        'src/App/MainProcess/**': { statements: 100, branches: 100, functions: 100, lines: 100 },
        'src/App/RendererProcess/**/*.ts': {
          statements: 100,
          branches: 100,
          functions: 100,
          lines: 100
        },
        'src/App/RendererProcess/App.vue': {
          statements: 100,
          branches: 100,
          functions: 100,
          lines: 100
        },
        'src/App/RendererProcess/AppMenu/**/*.vue': {
          statements: 100,
          branches: 100,
          functions: 100,
          lines: 100
        },
        'src/App/RendererProcess/BundleUpdate/**/*.vue': {
          statements: 100,
          branches: 100,
          functions: 100,
          lines: 100
        },
        'src/App/RendererProcess/Claude/**/*.vue': {
          statements: 100,
          branches: 100,
          functions: 100,
          lines: 100
        },
        'src/App/RendererProcess/Command/**/*.vue': {
          statements: 100,
          branches: 100,
          functions: 100,
          lines: 100
        },
        'src/App/RendererProcess/Comparison/**/*.vue': {
          statements: 100,
          branches: 100,
          functions: 100,
          lines: 100
        },
        'src/App/RendererProcess/ErrorLog/**/*.vue': {
          statements: 100,
          branches: 100,
          functions: 100,
          lines: 100
        },
        'src/App/RendererProcess/Home/**/*.vue': {
          statements: 100,
          branches: 100,
          functions: 100,
          lines: 100
        },
        'src/App/RendererProcess/LAN/**/*.vue': {
          statements: 100,
          branches: 100,
          functions: 100,
          lines: 100
        },
        'src/App/RendererProcess/Merge/**/*.vue': {
          statements: 100,
          branches: 100,
          functions: 100,
          lines: 100
        },
        'src/App/RendererProcess/Onboarding/**/*.vue': {
          statements: 100,
          branches: 100,
          functions: 100,
          lines: 100
        },
        'src/App/RendererProcess/Presentation/**/*.vue': {
          statements: 100,
          branches: 100,
          functions: 100,
          lines: 100
        },
        'src/App/RendererProcess/QuickLook/QuickLookCompose.vue': {
          statements: 100,
          branches: 100,
          functions: 100,
          lines: 100
        },
        'src/App/RendererProcess/Settings/**/*.vue': {
          statements: 100,
          branches: 100,
          functions: 100,
          lines: 100
        },
        'src/App/RendererProcess/Sharing/**/*.vue': {
          statements: 100,
          branches: 100,
          functions: 100,
          lines: 100
        },
        'src/App/RendererProcess/Sidebar/**/*.vue': {
          statements: 100,
          branches: 100,
          functions: 100,
          lines: 100
        },
        'src/App/RendererProcess/Snippets/**/*.vue': {
          statements: 100,
          branches: 100,
          functions: 100,
          lines: 100
        },
        'src/App/RendererProcess/TextTools/**/*.vue': {
          statements: 100,
          branches: 100,
          functions: 100,
          lines: 100
        },
        'src/App/RendererProcess/Toolbar/**/*.vue': {
          statements: 100,
          branches: 100,
          functions: 100,
          lines: 100
        },
        'src/App/RendererProcess/Vault/**/*.vue': {
          statements: 100,
          branches: 100,
          functions: 100,
          lines: 100
        },
        'src/App/RendererProcess/Window/**/*.vue': {
          statements: 100,
          branches: 100,
          functions: 100,
          lines: 100
        },
        'src/App/WindowApi/**': { statements: 100, branches: 100, functions: 100, lines: 100 },
        'src/Modules/Backup/**': { statements: 100, branches: 100, functions: 100, lines: 100 },
        'src/Modules/Claude/**': { statements: 100, branches: 100, functions: 100, lines: 100 },
        'src/Modules/Cli/**': { statements: 100, branches: 100, functions: 100, lines: 100 },
        'src/Modules/Clipboard/**': { statements: 100, branches: 100, functions: 100, lines: 100 },
        'src/Modules/LAN/*.ts': { statements: 100, branches: 100, functions: 100, lines: 100 },
        'src/Modules/LAN/Application/**': {
          statements: 100,
          branches: 100,
          functions: 100,
          lines: 100
        },
        'src/Modules/LAN/Contract/**': {
          statements: 100,
          branches: 100,
          functions: 100,
          lines: 100
        },
        'src/Modules/LAN/Domain/**': { statements: 100, branches: 100, functions: 100, lines: 100 },
        'src/Modules/LAN/Infrastructure/Discovery/**': {
          statements: 100,
          branches: 100,
          functions: 100,
          lines: 100
        },
        'src/Modules/LAN/Infrastructure/FrameCrypto/**': {
          statements: 100,
          branches: 100,
          functions: 100,
          lines: 100
        },
        'src/Modules/LAN/Infrastructure/Pairing/**': {
          statements: 100,
          branches: 100,
          functions: 100,
          lines: 100
        },
        'src/Modules/LAN/Infrastructure/PrivateAddress/**': {
          statements: 100,
          branches: 100,
          functions: 100,
          lines: 100
        },
        'src/Modules/LAN/Infrastructure/Runtime/**': {
          statements: 100,
          branches: 100,
          functions: 100,
          lines: 100
        },
        'src/Modules/LAN/Infrastructure/Storage/**': {
          statements: 100,
          branches: 100,
          functions: 100,
          lines: 100
        },
        'src/Modules/LAN/Renderer/**': {
          statements: 100,
          branches: 100,
          functions: 100,
          lines: 100
        },
        'src/Modules/Mail/**': { statements: 100, branches: 100, functions: 100, lines: 100 },
        'src/Modules/Merge/**': { statements: 100, branches: 100, functions: 100, lines: 100 },
        'src/Modules/Onboarding/**': { statements: 100, branches: 100, functions: 100, lines: 100 },
        'src/Modules/Runner/**': { statements: 100, branches: 100, functions: 100, lines: 100 },
        'src/Modules/Settings/**': { statements: 100, branches: 100, functions: 100, lines: 100 },
        'src/Modules/Sharing/**': { statements: 100, branches: 100, functions: 100, lines: 100 },
        'src/Modules/Snippets/**': { statements: 100, branches: 100, functions: 100, lines: 100 },
        'src/Modules/Spreadsheet/**': {
          statements: 100,
          branches: 100,
          functions: 100,
          lines: 100
        },
        'src/Modules/Tabs/**': { statements: 100, branches: 100, functions: 100, lines: 100 },
        'src/Modules/Vault/**': { statements: 100, branches: 100, functions: 100, lines: 100 },
        'src/Shared/**': { statements: 100, branches: 100, functions: 100, lines: 100 }
      },
      include: ['src/**/*.{ts,vue}']
    }
  }
})
