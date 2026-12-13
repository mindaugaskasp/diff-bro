// Gates for TypeScript, and only TypeScript: nothing here matches a .js file.
// The numbers and tables are specs/2026-12-10-typescript-migration/plan.md → Gates.
import tseslint from 'typescript-eslint'
import unicorn from 'eslint-plugin-unicorn'
import oxlint from 'eslint-plugin-oxlint'
import vueParser from 'vue-eslint-parser'
import { plugin as diffbro } from './eslint-rules/plugin.ts'
import { CAST_ALLOWLIST } from './eslint-rules/castAllowlist.ts'

const TS_FILES = ['**/*.ts']
// A .vue under the new layout is `<script setup lang="ts">` by rule; the legacy
// tree's components are JavaScript and keep the rules they have.
const TS_VUE_FILES = ['src/Modules/**/*.vue', 'src/Shared/**/*.vue', 'src/App/**/*.vue']
const TYPED_FILES = [...TS_FILES, ...TS_VUE_FILES]
const TS_TEST_FILES = ['tests/**/*.ts']

const scoped = (configs, files) => configs.map((config) => ({ ...config, files }))

const QUESTION = ['is', 'has', 'can', 'should', 'will', 'may']
const PLAIN = { leadingUnderscore: 'forbid', trailingUnderscore: 'forbid' }

const NAMING_CONVENTION = [
  { selector: ['class', 'interface', 'typeAlias'], format: ['PascalCase'], ...PLAIN },
  {
    selector: 'interface',
    format: ['PascalCase'],
    custom: { regex: '^I[A-Z]', match: false },
    ...PLAIN
  },
  { selector: 'class', format: ['PascalCase'], custom: { regex: 'Impl$', match: false }, ...PLAIN },
  { selector: 'typeParameter', format: ['PascalCase'], custom: { regex: '^T[A-Z]', match: true } },
  {
    selector: ['function', 'classMethod', 'typeMethod', 'objectLiteralMethod', 'parameter'],
    format: ['camelCase'],
    ...PLAIN
  },
  // noUnusedParameters accepts an unused parameter only behind an underscore.
  {
    selector: 'parameter',
    modifiers: ['unused'],
    format: ['camelCase'],
    leadingUnderscore: 'require',
    trailingUnderscore: 'forbid'
  },
  { selector: 'variable', format: ['camelCase'], ...PLAIN },
  { selector: 'variable', modifiers: ['const', 'global'], format: ['UPPER_CASE', 'camelCase'] },
  {
    selector: 'variable',
    modifiers: ['const'],
    filter: { regex: 'Schema$', match: true },
    format: ['PascalCase']
  },
  { selector: 'import', format: ['camelCase', 'PascalCase'] },
  {
    selector: ['variable', 'parameter', 'classProperty', 'typeProperty', 'parameterProperty'],
    types: ['boolean'],
    // D39: Result's discriminant is `ok`, the word every existing handler uses.
    filter: { regex: '^ok$', match: false },
    format: ['PascalCase'],
    prefix: QUESTION,
    ...PLAIN
  }
]

const RESTRICTED_SYNTAX = [
  {
    selector: 'TSEnumDeclaration',
    message: 'No enum: use a union of string literals or an `as const` object.'
  },
  {
    // Hard rule 8: this entry compiles schemas with the Function constructor.
    selector: 'ImportDeclaration[source.value="zod/compile"]',
    message: 'zod/compile builds parsers with new Function, which the CSP forbids.'
  }
]

// Hard rule 8: src/Shared/Kernel/z.ts switches Zod to jitless before any schema
// can be built. A schema built from a direct import could be built before that.
const ZOD_ONLY_THROUGH_KERNEL = {
  selector: 'ImportDeclaration[source.value="zod"]',
  message: 'Import z from src/Shared/Kernel/z, which configures Zod to run without new Function.'
}
const ZOD_ENTRY_FILES = ['src/Shared/Kernel/z.ts', 'tests/Shared/Kernel/z.test.ts']

const TYPE_DISCIPLINE = {
  '@typescript-eslint/no-explicit-any': 'error',
  '@typescript-eslint/no-unsafe-argument': 'error',
  '@typescript-eslint/no-unsafe-assignment': 'error',
  '@typescript-eslint/no-unsafe-call': 'error',
  '@typescript-eslint/no-unsafe-member-access': 'error',
  '@typescript-eslint/no-unsafe-return': 'error',
  '@typescript-eslint/no-non-null-assertion': 'error',
  '@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'never' }],
  '@typescript-eslint/ban-ts-comment': [
    'error',
    {
      'ts-ignore': true,
      'ts-nocheck': true,
      'ts-expect-error': 'allow-with-description',
      minimumDescriptionLength: 10
    }
  ],
  '@typescript-eslint/explicit-function-return-type': 'error',
  '@typescript-eslint/explicit-module-boundary-types': 'error',
  '@typescript-eslint/explicit-member-accessibility': 'error',
  '@typescript-eslint/prefer-readonly': 'error',
  '@typescript-eslint/switch-exhaustiveness-check': 'error',
  '@typescript-eslint/no-floating-promises': 'error',
  '@typescript-eslint/no-misused-promises': 'error',
  '@typescript-eslint/only-throw-error': 'error',
  'no-empty': 'error',
  '@typescript-eslint/consistent-type-imports': 'error',
  'no-restricted-syntax': ['error', ...RESTRICTED_SYNTAX, ZOD_ONLY_THROUGH_KERNEL],
  'no-param-reassign': ['error', { props: true }]
}

const SHAPE = {
  'max-lines-per-function': ['error', { max: 30, skipBlankLines: false, skipComments: false }],
  'max-statements': ['error', 15],
  'max-classes-per-file': ['error', 1],
  'max-params': 'off',
  '@typescript-eslint/max-params': ['error', { max: 3 }],
  complexity: ['error', 6],
  'sonarjs/cognitive-complexity': ['error', 8],
  'max-depth': ['error', 2],
  'max-nested-callbacks': ['error', 2],
  'no-else-return': ['error', { allowElseIf: false }],
  'no-lonely-if': 'error',
  'unicorn/no-negated-condition': 'error',
  'unicorn/no-for-each': 'error',
  'diffbro/prefer-guard-clause': 'error'
}

const CLASS_DESIGN = {
  'diffbro/no-inheritance': 'error',
  '@typescript-eslint/no-extraneous-class': 'error',
  'class-methods-use-this': 'off',
  // Checkpoint, 2026-12-11: a stateless adapter may be a class behind its port.
  '@typescript-eslint/class-methods-use-this': [
    'error',
    { ignoreClassesThatImplementAnInterface: true }
  ],
  'diffbro/no-public-mutable-field': 'error',
  'diffbro/max-class-lines': ['error', { max: 150 }],
  'diffbro/max-public-methods': ['error', { max: 7 }],
  'diffbro/max-constructor-dependencies': ['error', { max: 4 }]
}

const NAMING = {
  'diffbro/naming/predicate-reads-as-question': 'error',
  'diffbro/naming/no-bare-modifier': 'error',
  'diffbro/naming/mutator-returns-nothing': 'error',
  'diffbro/naming/reader-does-not-mutate': 'error',
  'diffbro/naming/get-is-allowlisted': 'error',
  'diffbro/naming/io-verb-is-async': 'error',
  'diffbro/naming/banned-vocabulary': 'error'
}

// Read the src/Modules layout; each is silent outside the layer it is about.
const LAYOUT = {
  'diffbro/naming/class-role-suffix': 'error',
  'diffbro/naming/domain-term-in-glossary': ['error', { glossary: 'docs/glossary.md' }],
  'diffbro/naming/single-export': 'error',
  'diffbro/constructor-injects-interfaces': 'error',
  'diffbro/no-new-in-application': 'error',
  'diffbro/no-inferred-duplicate': 'error',
  'diffbro/no-key-material-in-contract': 'error',
  'diffbro/result-at-boundary': 'error',
  // D43: Electron's IPC is touched in one adapter per process, and nowhere else.
  'diffbro/channel-requires-schema': [
    'error',
    { adapters: ['src/App/Main/startModules.ts', 'src/App/Preload/index.ts'] }
  ]
}

const PARSER_OPTIONS = {
  projectService: true,
  tsconfigRootDir: import.meta.dirname,
  extraFileExtensions: ['.vue']
}

export const typescriptConfig = [
  ...scoped(
    [...tseslint.configs.strictTypeChecked, ...tseslint.configs.stylisticTypeChecked],
    TYPED_FILES
  ),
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
  // oxlint runs first and owns these; ESLint stops repeating them. Placed before
  // the tables so that nothing below can be switched off by it.
  ...scoped(oxlint.buildFromOxlintConfigFile('./.oxlintrc.json'), TYPED_FILES),
  {
    files: TYPED_FILES,
    plugins: { unicorn, diffbro },
    rules: {
      ...TYPE_DISCIPLINE,
      ...SHAPE,
      ...CLASS_DESIGN,
      ...NAMING,
      ...LAYOUT,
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
  { files: ZOD_ENTRY_FILES, rules: { 'no-restricted-syntax': ['error', ...RESTRICTED_SYNTAX] } },
  // D25: tests carry the compiler flags and the naming rules, not the size caps.
  {
    files: TS_TEST_FILES,
    rules: {
      'max-lines': 'off',
      'max-lines-per-function': 'off',
      'max-statements': 'off',
      'max-nested-callbacks': 'off'
    }
  },
  ...(CAST_ALLOWLIST.length > 0
    ? [
        {
          files: CAST_ALLOWLIST.map((allowance) => allowance.file),
          rules: {
            '@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'as' }]
          }
        }
      ]
    : [])
]
