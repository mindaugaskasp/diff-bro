// Runs the in-repo naming rules, and nothing else, over JavaScript that has not
// been converted yet. No type information: the rules fall back to syntax.
import { ESLint } from 'eslint'
import vueParser from 'vue-eslint-parser'
import { NAMING_RULES, plugin } from '../../eslint-rules/plugin.ts'
import { repoRelative } from './structure.mjs'

export const LEGACY_GLOBS = ['src/**/*.js', 'src/**/*.vue', 'tests/**/*.js']

const RULE_PREFIX = 'diffbro/naming/'
const rules = Object.fromEntries(
  Object.keys(NAMING_RULES).map((name) => [`diffbro/${name}`, 'error'])
)

// A .vue under the new layout is TypeScript and answers to eslint.typescript.mjs.
const TYPED_VUE = ['src/Modules/**/*.vue', 'src/Shared/**/*.vue', 'src/App/**/*.vue']

const config = [
  { ignores: TYPED_VUE },
  { files: ['**/*.vue'], languageOptions: { parser: vueParser } },
  {
    files: ['**/*.js', '**/*.vue'],
    languageOptions: { ecmaVersion: 'latest', sourceType: 'module' },
    linterOptions: { reportUnusedDisableDirectives: 'off' },
    plugins: { diffbro: plugin },
    rules
  }
]

/**
 * @param {string} root
 * @param {string[]} targets   globs or files, repo-relative
 * @returns {Promise<Record<string, number>>} violations per file; clean files are absent
 */
export async function namingViolations(root, targets) {
  // Inline config is ignored on purpose: a disable comment must not hide debt.
  const eslint = new ESLint({
    cwd: root,
    overrideConfigFile: true,
    overrideConfig: config,
    allowInlineConfig: false,
    errorOnUnmatchedPattern: false
  })
  const counts = {}
  for (const result of await eslint.lintFiles(targets)) {
    const file = repoRelative(root, result.filePath)
    const fatal = result.messages.find((message) => message.fatal)
    if (fatal) throw new Error(`${file}:${fatal.line} could not be parsed: ${fatal.message}`)
    const count = result.messages.filter((message) =>
      message.ruleId?.startsWith(RULE_PREFIX)
    ).length
    if (count > 0) counts[file] = count
  }
  return counts
}
