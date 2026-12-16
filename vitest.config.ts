import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'

// Narrows a mutation run to one suite (stryker.config.ts).
const MUTATE_SUITE = process.env['MUTATE_SUITE']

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
    environment: 'jsdom',
    // localStorage needs a non-opaque origin in jsdom
    environmentOptions: { jsdom: { url: 'http://localhost/' } },
    setupFiles: ['tests/setup.ts', 'tests/legacyVaultBridge.ts'],
    include:
      MUTATE_SUITE === undefined || MUTATE_SUITE === ''
        ? ['tests/**/*.test.ts']
        : [`${MUTATE_SUITE}/**/*.test.ts`],
    // A hang detector sized for the slowest platform (the Windows runner, ~7x), not a budget.
    testTimeout: 20_000,
    coverage: {
      provider: 'v8',
      reporter: ['text-summary', 'text'],
      // Every file under src/ is covered whole; a gap fails the build.
      thresholds: { statements: 100, branches: 100, functions: 100, lines: 100 },
      include: ['src/**/*.{ts,vue}']
    }
  }
})
