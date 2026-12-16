// no-raw-text in its own config, so the i18n plugin's parser settings stay out of
// the main lint run. scripts/checkRawText.ts holds the count at 0.
import pluginVue from 'eslint-plugin-vue'
import vueI18n from '@intlify/eslint-plugin-vue-i18n'
import tseslint from 'typescript-eslint'
import type { TSESLint } from '@typescript-eslint/utils'

const TYPED_VUE = ['src/Modules/**/*.vue', 'src/Shared/**/*.vue', 'src/App/**/*.vue']

const RAW_TEXT: TSESLint.FlatConfig.Config[] = [
  { files: TYPED_VUE, languageOptions: { parserOptions: { parser: tseslint.parser } } },
  {
    files: TYPED_VUE,
    settings: { 'vue-i18n': { localeDir: './src/Shared/I18n/*.json' } },
    rules: {
      '@intlify/vue-i18n/no-raw-text': [
        'error',
        {
          // A keyboard chord, a code sample and a brand name are not copy.
          ignoreNodes: ['style', 'pre', 'code', 'kbd'],
          ignorePattern: '^[\\s\\d\\p{P}\\p{S}]*$',
          ignoreText: ['·', '—', '×', 'Diff Bro']
        }
      ]
    }
  }
]

// vue-i18n's preset declares `files?: undefined`, which exactOptionalPropertyTypes
// refuses as a Config, so its blocks keep their own type.
type I18nPresetBlock = (typeof vueI18n.configs)['flat/base'][number]

const CONFIG: (TSESLint.FlatConfig.Config | I18nPresetBlock)[] = [
  { ignores: ['build/**', 'node_modules/**', '.claude/**'] },
  ...pluginVue.configs['flat/base'],
  ...vueI18n.configs['flat/base'],
  ...RAW_TEXT
]

export default CONFIG
