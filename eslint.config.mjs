import js from '@eslint/js'
import pluginVue from 'eslint-plugin-vue'
import prettier from 'eslint-config-prettier'
import sonarjs from 'eslint-plugin-sonarjs'
import globals from 'globals'
import { typescriptConfig } from './eslint.typescript.mjs'

// The renderer/main fence (hard rule 3). Shared rather than repeated because
// no-restricted-imports is REPLACED, not merged, by a later block — a config
// that re-sets it for a subdirectory silently drops this ban for those files.
const banned = (names, message) =>
  names.flatMap((n) => [n, `node:${n}`]).map((name) => ({ name, message }))
const SOCKET_MODULES = banned(
  ['net', 'dgram'],
  'Sockets live only in src/Modules/LAN/Infrastructure, which binds to private interfaces (hard rule 1).'
)
const WEB_MODULES = banned(
  ['http', 'https', 'http2', 'tls'],
  'DiffBro makes no web requests and runs no web server (hard rule 1).'
)

const HTML_SINK_MESSAGE =
  'Markup reaches the page only through Vue text interpolation (hard rule 8).'
const HTML_SINKS = ['innerHTML', 'outerHTML', 'insertAdjacentHTML'].map((property) => ({
  property,
  message: HTML_SINK_MESSAGE
}))

const NO_NODE_IN_RENDERER = {
  paths: [
    {
      name: 'electron',
      message: 'Renderer code must use window.api (preload), never electron directly.'
    }
  ],
  patterns: [
    {
      group: [
        'node:*',
        'fs',
        'fs/*',
        'path',
        'crypto',
        'child_process',
        'os',
        'net',
        'http',
        'https'
      ],
      message: 'Node built-ins are main-process only. Add an IPC handler instead.'
    }
  ]
}

export default [
  // `.claude/` holds agent worktrees — whole checkouts of this repo, nested
  // inside it. Linting them makes `npm run check` report someone else's
  // half-finished code as this tree's failure.
  // Playwright's output: traces copy page scripts, and a kept failure would fail every later check.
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

  // Duplication / cognitive-load detection. Only the structural rules are on:
  // the plugin's full recommended set is opinionated far beyond what this
  // codebase wants, and lint-time only — nothing here ships in the app.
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

  {
    rules: {
      'prefer-const': 'error',
      'no-var': 'error',
      eqeqeq: ['error', 'smart'],
      // Security: these must never appear anywhere in this codebase.
      'no-eval': 'error',
      'no-implied-eval': 'error',
      'no-new-func': 'error',
      'vue/no-v-html': 'error',
      // A template expression is evaluated against the COMPONENT, not global
      // scope, and Vue's allowed-globals list has no `window`. ESLint cannot see
      // that on its own: renderer files are given browser globals, so
      // vue/no-undef-properties considers `window` legitimately defined and says
      // nothing — which is how `@click="run(window.api.cliInstall)"` shipped and
      // threw on every click.
      'vue/no-restricted-syntax': [
        'error',
        {
          selector:
            'MemberExpression > Identifier.object[name=/^(window|document|globalThis|navigator|localStorage)$/]',
          message:
            'A template cannot reach browser globals — Vue resolves identifiers against the component. Expose it from <script setup> instead.'
        }
      ],
      // Naming. All three already hold by hand across the tree; they are set so
      // the first slip fails a build instead of waiting for review.
      camelcase: ['error', { properties: 'never' }],
      // Only the `new lowercase()` half: capIsNew would fail the SCREAMING_CASE
      // test factories (FILE(), SURFACE()), which are not constructors.
      'new-cap': ['error', { capIsNew: false }],
      // Function shape. A function that trips these is usually two functions,
      // and a call with five positional arguments wants an options object.
      complexity: ['error', 10],
      'max-depth': ['error', 3],
      'max-params': ['error', 4],
      // Prettier owns formatting; keep vue templates out of fights with it.
      'vue/max-attributes-per-line': 'off',
      'vue/singleline-html-element-content-newline': 'off',
      'vue/html-self-closing': 'off'
    }
  },

  // Shipped code only. Tests reach into store internals (`store._shoot`) and
  // e2e namespaces its page-evaluated probes on `window.__…`; both are correct
  // where they are, and neither is naming this app's own surface. A Pinia
  // action prefixed `_` survives the rule anyway — it is an object property,
  // which no-underscore-dangle does not check.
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

  // Structure guard for components: a .vue file past this length is doing too
  // much. Split the markup into child components and move logic into
  // composables/ or utils/ — raising the cap is not the fix.
  {
    files: ['**/*.vue'],
    rules: {
      'max-lines': ['error', { max: 250, skipBlankLines: false, skipComments: false }],
      // Sharper than the file cap: a 200-line template hiding behind a 20-line
      // script is still a component doing too much. (CSS can't be capped here —
      // it lives in components/styles/<Name>.css and never in the SFC.)
      'vue/max-lines-per-block': ['error', { template: 120, script: 100, skipBlankLines: false }],
      // Style blocks must be `src`-linked, never inline.
      'vue/block-lang': ['error', { style: { allowNoLang: true } }],
      // Templates are stringly-typed: without these, a renamed component or
      // property silently renders nothing instead of failing.
      // i18n-t is registered globally by the vue-i18n plugin (src/Shared/I18n).
      // It renders one message with markup as named slots, so a sentence stays a
      // sentence instead of being split into untranslatable fragments.
      'vue/no-undef-components': ['error', { ignorePatterns: ['component', 'i18n-t'] }],
      'vue/no-undef-properties': 'error',
      'vue/no-unused-refs': 'error',
      'vue/component-name-in-template-casing': ['error', 'PascalCase'],
      'vue/custom-event-name-casing': ['error', 'camelCase'],
      'vue/require-explicit-emits': 'error'
    }
  },

  // Node processes.
  {
    files: ['electron.vite.config.mjs', 'scripts/**'],
    languageOptions: { globals: { ...globals.node } }
  },

  // Hard rule 1: the only sockets are the LAN ones, and they live in
  // src/Modules/LAN/Infrastructure. The renderer's own block bans every Node
  // module, so its folders are left to it: a second block would replace it.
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

  // Renderer: browser only. It must never touch Node or Electron directly —
  // everything goes through the window.api preload surface.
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

  // Tests: Node + browser globals (jsdom), vitest's are imported explicitly.
  {
    files: ['tests/**', 'vitest.config.mjs', 'eslint.config.mjs'],
    languageOptions: { globals: { ...globals.node, ...globals.browser } }
  },

  // E2E: Playwright driver code runs in Node and launches the built Electron
  // app; `test`/`expect` are imported. Page-evaluated callbacks reference
  // browser globals, so allow both. A fixture that depends on no other fixture
  // takes Playwright's mandatory `{}` first argument — that empty pattern is the
  // framework idiom, not a mistake.
  {
    files: ['e2e/**', 'playwright.config.mjs', 'design/**'],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
    rules: { 'no-empty-pattern': 'off' }
  },

  // Last, so a block above cannot loosen a TypeScript file.
  ...typescriptConfig,

  // src/ and tests/ are TypeScript. No inline comment can switch this off.
  {
    files: ['{src,tests}/**/*.{js,mjs,cjs,jsx}'],
    linterOptions: { noInlineConfig: true },
    rules: {
      'no-restricted-syntax': [
        'error',
        { selector: 'Program', message: 'src/ and tests/ are TypeScript: write this file as .ts.' }
      ]
    }
  }
]
