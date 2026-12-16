import type { TSESLint } from '@typescript-eslint/utils'
import { HTML_SINKS, HTML_SINK_MESSAGE } from './importFences.ts'

export const componentConfig: TSESLint.FlatConfig.Config[] = [
  // Shipped code only: tests reach store internals and e2e namespaces probes on `window.__…`.
  {
    files: ['src/**'],
    rules: {
      'no-underscore-dangle': ['error', { allowAfterThis: true, allowFunctionParams: true }]
    }
  },
  // Hard rule 8, the sinks v-html shares. Tests keep them: jsdom setup writes the body.
  {
    files: ['src/**'],
    rules: {
      'no-restricted-properties': ['error', ...HTML_SINKS],
      'vue/no-restricted-v-bind': [
        'error',
        { argument: '/^(innerHTML|outerHTML|inner-html|outer-html)$/', message: HTML_SINK_MESSAGE }
      ]
    }
  },
  {
    files: ['**/*.vue'],
    rules: {
      'max-lines': ['error', { max: 250, skipBlankLines: false, skipComments: false }],
      'vue/max-lines-per-block': ['error', { template: 120, script: 100, skipBlankLines: false }],
      'vue/block-lang': ['error', { style: { allowNoLang: true } }],
      // i18n-t is registered globally by the vue-i18n plugin (src/Shared/I18n).
      'vue/no-undef-components': ['error', { ignorePatterns: ['component', 'i18n-t'] }],
      'vue/no-undef-properties': 'error',
      'vue/no-unused-refs': 'error',
      'vue/component-name-in-template-casing': ['error', 'PascalCase'],
      'vue/custom-event-name-casing': ['error', 'camelCase'],
      'vue/require-explicit-emits': 'error'
    }
  }
]
