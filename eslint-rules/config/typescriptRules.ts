// The numbers and tables are specs/2026-12-10-typescript-migration/plan.md → Gates.
import type { TSESLint } from '@typescript-eslint/utils'

export const RESTRICTED_SYNTAX = [
  {
    selector: 'TSEnumDeclaration',
    message: 'No enum: use a union of string literals or an `as const` object.'
  },
  {
    selector: 'ImportDeclaration[source.value="zod/compile"]',
    message: 'zod/compile builds parsers with new Function, which the CSP forbids.'
  }
]

// Hard rule 8: src/Shared/Kernel/z.ts switches Zod to jitless before any schema
// can be built. A schema built from a direct import could be built before that.
export const ZOD_ONLY_THROUGH_KERNEL = {
  selector: 'ImportDeclaration[source.value="zod"]',
  message: 'Import z from src/Shared/Kernel/z, which configures Zod to run without new Function.'
}

// Hard rule 8: markup is parsed into the page in one place, MermaidDiagram.vue,
// and only after the diagram desk has sanitised it.
const HTML_PARSE = {
  selector: 'CallExpression[callee.property.name="parseFromString"][arguments.1.value="text/html"]',
  message: 'Parse markup only in MermaidDiagram.vue, after DOMPurify (hard rule 8).'
}

export const SOURCE_SYNTAX: TSESLint.FlatConfig.Rules = {
  'no-restricted-syntax': ['error', ...RESTRICTED_SYNTAX, ZOD_ONLY_THROUGH_KERNEL, HTML_PARSE]
}

export const MARKUP_ADOPTER = 'src/Modules/Comparison/Renderer/Components/MermaidDiagram.vue'

const TYPE_DISCIPLINE: TSESLint.FlatConfig.Rules = {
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

const SHAPE: TSESLint.FlatConfig.Rules = {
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

const CLASS_DESIGN: TSESLint.FlatConfig.Rules = {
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

const NAMING: TSESLint.FlatConfig.Rules = {
  'diffbro/naming/predicate-reads-as-question': 'error',
  'diffbro/naming/no-bare-modifier': 'error',
  'diffbro/naming/mutator-returns-nothing': 'error',
  'diffbro/naming/reader-does-not-mutate': 'error',
  'diffbro/naming/get-is-allowlisted': 'error',
  'diffbro/naming/io-verb-is-async': 'error',
  'diffbro/naming/banned-vocabulary': 'error'
}

// Read the src/Modules layout; each is silent outside the layer it is about.
const LAYOUT: TSESLint.FlatConfig.Rules = {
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
    { adapters: ['src/App/MainProcess/startModules.ts', 'src/App/WindowApi/index.ts'] }
  ]
}

export const TYPESCRIPT_RULES: TSESLint.FlatConfig.Rules = {
  ...TYPE_DISCIPLINE,
  ...SHAPE,
  ...CLASS_DESIGN,
  ...NAMING,
  ...LAYOUT
}
