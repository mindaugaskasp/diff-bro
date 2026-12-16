import js from '@eslint/js'
import pluginVue from 'eslint-plugin-vue'
import prettier from 'eslint-config-prettier'
import sonarjs from 'eslint-plugin-sonarjs'
import type { TSESLint } from '@typescript-eslint/utils'

const GENERAL_RULES: TSESLint.FlatConfig.Rules = {
  'prefer-const': 'error',
  'no-var': 'error',
  eqeqeq: ['error', 'smart'],
  'no-eval': 'error',
  'no-implied-eval': 'error',
  'no-new-func': 'error',
  'vue/no-v-html': 'error',
  // A template resolves identifiers against the component, and Vue's allowed
  // globals have no `window`; with browser globals declared, vue/no-undef-properties
  // cannot see it — `@click="run(window.api.cliInstall)"` shipped and threw.
  'vue/no-restricted-syntax': [
    'error',
    {
      selector:
        'MemberExpression > Identifier.object[name=/^(window|document|globalThis|navigator|localStorage)$/]',
      message:
        'A template cannot reach browser globals — Vue resolves identifiers against the component. Expose it from <script setup> instead.'
    }
  ],
  camelcase: ['error', { properties: 'never' }],
  // capIsNew would fail the SCREAMING_CASE test factories (FILE(), SURFACE()).
  'new-cap': ['error', { capIsNew: false }],
  complexity: ['error', 10],
  'max-depth': ['error', 3],
  'max-params': ['error', 4],
  'vue/max-attributes-per-line': 'off',
  'vue/singleline-html-element-content-newline': 'off',
  'vue/html-self-closing': 'off'
}

export const javascriptConfig: TSESLint.FlatConfig.Config[] = [
  // `.claude/` holds agent worktrees, whole checkouts nested in this one. A kept
  // Playwright trace copies page scripts and would fail every later check.
  {
    ignores: [
      'build/**',
      'dist/**',
      'node_modules/**',
      '.claude/**',
      'test-results/**',
      'playwright-report/**',
      'e2e-failures/**',
      '.stryker-tmp/**'
    ]
  },
  js.configs.recommended,
  ...pluginVue.configs['flat/recommended'],
  prettier,
  // Only the structural sonarjs rules: its recommended set goes far beyond this codebase.
  {
    plugins: { sonarjs },
    rules: {
      'sonarjs/no-identical-functions': 'error',
      'sonarjs/no-all-duplicated-branches': 'error',
      'sonarjs/no-identical-conditions': 'error',
      'sonarjs/no-redundant-boolean': 'error',
      'sonarjs/no-collapsible-if': 'error',
      'sonarjs/prefer-immediate-return': 'error',
      'sonarjs/cognitive-complexity': ['error', 15]
    }
  },
  { rules: GENERAL_RULES }
]
