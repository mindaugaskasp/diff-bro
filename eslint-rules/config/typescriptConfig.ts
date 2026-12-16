// Gates for TypeScript, and only TypeScript: nothing here matches a .js file.
import path from 'node:path'
import tseslint from 'typescript-eslint'
import unicorn from 'eslint-plugin-unicorn'
import oxlint from 'eslint-plugin-oxlint'
import vueParser from 'vue-eslint-parser'
import type { TSESLint } from '@typescript-eslint/utils'
import { plugin as diffbro } from '../plugin.ts'
import { CAST_ALLOWLIST } from '../castAllowlist.ts'
import { NAMING_CONVENTION } from './namingConvention.ts'
import {
  MARKUP_ADOPTER,
  RESTRICTED_SYNTAX,
  SOURCE_SYNTAX,
  TYPESCRIPT_RULES,
  ZOD_ONLY_THROUGH_KERNEL
} from './typescriptRules.ts'

const TS_FILES = ['**/*.ts', '**/*.mts']
// A component is `<script setup lang="ts">` by rule.
const TS_VUE_FILES = ['src/**/*.vue']
const TYPED_FILES = [...TS_FILES, ...TS_VUE_FILES]
const ZOD_ENTRY_FILES = ['src/Shared/Kernel/z.ts', 'tests/Shared/Kernel/z.test.ts']

// A click on `.editor` does not wait for Monaco's hidden input to take focus.
const RAW_EDITOR_CLICK = {
  selector:
    "CallExpression[callee.property.name='click'] CallExpression[callee.property.name='locator'][arguments.0.value=/^\\.(monaco-)?editor$/]",
  message: 'Use focusEditor, typeInEditor or insertInEditor from tests/e2e/Support/monaco.ts.'
}

// expect.poll fails at once, without retrying, when its callback throws.
const THROWING_POLL = {
  selector:
    "CallExpression[callee.object.name='expect'][callee.property.name='poll'] > ArrowFunctionExpression > CallExpression.body[callee.name='readFileSync']",
  message: 'A file not yet written throws: poll fileText from tests/e2e/Support/fileText.ts.'
}

const configsFor = (
  files: string[],
  configs: readonly TSESLint.FlatConfig.Config[]
): TSESLint.FlatConfig.Config[] => configs.map((config) => ({ ...config, files }))

const PARSER_OPTIONS = {
  projectService: true,
  tsconfigRootDir: path.resolve(import.meta.dirname, '..', '..'),
  extraFileExtensions: ['.vue']
}

const CAST_ALLOWANCES: TSESLint.FlatConfig.Config[] = CAST_ALLOWLIST.map(
  (allowance) => allowance.file
).map((file) => ({
  files: [file],
  rules: { '@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'as' }] }
}))

export const typescriptConfig: TSESLint.FlatConfig.Config[] = [
  ...configsFor(TYPED_FILES, [
    ...tseslint.configs.strictTypeChecked,
    ...tseslint.configs.stylisticTypeChecked
  ]),
  { files: TS_FILES, languageOptions: { parserOptions: PARSER_OPTIONS } },
  {
    files: TS_VUE_FILES,
    languageOptions: {
      parser: vueParser,
      parserOptions: { ...PARSER_OPTIONS, parser: tseslint.parser }
    },
    rules: {
      'vue/block-lang': ['error', { script: { lang: 'ts' }, style: { allowNoLang: true } }],
      'vue/define-props-declaration': ['error', 'type-based'],
      'vue/define-emits-declaration': ['error', 'type-based']
    }
  },
  // oxlint runs first and owns these; placed before the tables so it cannot switch them off.
  ...configsFor(TYPED_FILES, oxlint.buildFromOxlintConfigFile('./.oxlintrc.json')),
  {
    files: TYPED_FILES,
    plugins: { unicorn, diffbro },
    rules: {
      ...TYPESCRIPT_RULES,
      '@typescript-eslint/naming-convention': ['error', ...NAMING_CONVENTION]
    }
  },
  {
    files: TS_FILES,
    rules: {
      'max-lines': ['error', { max: 200, skipBlankLines: false, skipComments: false }],
      'unicorn/filename-case': [
        'error',
        { cases: { camelCase: true, pascalCase: true }, checkDirectories: false }
      ]
    }
  },
  { files: ['src/**/*.ts'], rules: { 'diffbro/naming/filename-matches-export': 'error' } },
  { files: ['src/**/*.{ts,vue}'], ignores: [MARKUP_ADOPTER], rules: SOURCE_SYNTAX },
  { files: ZOD_ENTRY_FILES, rules: { 'no-restricted-syntax': ['error', ...RESTRICTED_SYNTAX] } },
  // D25: tests carry the compiler flags and the naming rules, not the size caps.
  {
    files: ['tests/**/*.ts'],
    rules: {
      'max-lines': 'off',
      'max-lines-per-function': 'off',
      'max-statements': 'off',
      'max-nested-callbacks': 'off'
    }
  },
  // An e2e callback destructures the Electron module it is handed (`{ BrowserWindow }`),
  // and these two specs stub a channel's answer in main's place.
  {
    files: [
      'tests/e2e/App/BundleUpdate/updateNotice.spec.ts',
      'tests/e2e/Modules/Comparison/overwrite.spec.ts'
    ],
    rules: { 'diffbro/channel-requires-schema': 'off' }
  },
  {
    files: ['tests/e2e/**/*.ts'],
    rules: {
      '@typescript-eslint/naming-convention': [
        'error',
        ...NAMING_CONVENTION,
        { selector: 'parameter', modifiers: ['destructured'], format: ['camelCase', 'PascalCase'] }
      ],
      'no-restricted-syntax': [
        'error',
        ...RESTRICTED_SYNTAX,
        ZOD_ONLY_THROUGH_KERNEL,
        RAW_EDITOR_CLICK,
        THROWING_POLL
      ]
    }
  },
  {
    files: ['tests/e2e/Support/monaco.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        ...RESTRICTED_SYNTAX,
        ZOD_ONLY_THROUGH_KERNEL,
        THROWING_POLL
      ]
    }
  },
  ...CAST_ALLOWANCES
]
