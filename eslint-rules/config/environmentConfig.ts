import globals from 'globals'
import type { TSESLint } from '@typescript-eslint/utils'
import { NO_NODE_IN_RENDERER, SOCKET_MODULES, WEB_MODULES } from './importFences.ts'

const NODE_AND_BROWSER = { ...globals.node, ...globals.browser }

export const environmentConfig: TSESLint.FlatConfig.Config[] = [
  {
    files: ['*.ts', '.dependency-cruiser.ts', 'scripts/**'],
    languageOptions: { globals: { ...globals.node } }
  },
  // Hard rule 1. The renderer's folders are left to its own block, which bans
  // every Node module: a second block would replace it.
  {
    files: ['src/Modules/**', 'src/App/MainProcess/**', 'src/App/WindowApi/**', 'src/Shared/**'],
    ignores: [
      'src/Modules/LAN/Infrastructure/**',
      'src/Modules/*/Renderer/**',
      'src/Modules/*/renderer.ts',
      'src/Shared/Ui/**'
    ],
    rules: { 'no-restricted-imports': ['error', { paths: [...SOCKET_MODULES, ...WEB_MODULES] }] }
  },
  {
    files: ['src/Modules/LAN/Infrastructure/**'],
    rules: { 'no-restricted-imports': ['error', { paths: WEB_MODULES }] }
  },
  {
    files: [
      'src/Modules/*/Renderer/**',
      'src/Modules/*/renderer.ts',
      'src/Shared/Ui/**',
      'src/App/RendererProcess/**'
    ],
    languageOptions: { globals: { ...globals.browser } },
    rules: {
      'no-restricted-imports': ['error', NO_NODE_IN_RENDERER]
    }
  },
  { files: ['tests/**'], languageOptions: { globals: NODE_AND_BROWSER } },
  // A fixture that depends on no other takes Playwright's mandatory `{}` first argument.
  {
    files: ['tests/e2e/**', 'playwright.config.mts', 'design/**'],
    languageOptions: { globals: NODE_AND_BROWSER },
    rules: { 'no-empty-pattern': 'off' }
  }
]
