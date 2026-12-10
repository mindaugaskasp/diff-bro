// What the hooks run, kept apart from running it so the file selection is tested.

const LINTABLE = /\.(js|mjs|cjs|ts|vue)$/
const TYPESCRIPT = /\.ts$|^src\/(Modules|Shared|App)\/.*\.vue$/
const LEGACY = /^(src|tests)\/.*\.(js|vue)$/
// The scope of `npm run format`; anything else has never been held to Prettier.
const FORMATTED = /^(src\/.*\.(js|ts|vue|css)|tests\/.*\.(js|ts)|eslint-rules\/.*\.ts|[^/]+\.mjs)$/
const IGNORED = /^(build|dist|node_modules|\.claude|test-results|playwright-report|e2e-failures)\//

const MINIMUM_NODE = [22, 18]

/** @param {string} version  process.versions.node */
export function isSupportedNode(version) {
  const [major, minor] = version.split('.').map(Number)
  return major > MINIMUM_NODE[0] || (major === MINIMUM_NODE[0] && minor >= MINIMUM_NODE[1])
}

/**
 * @param {string[]} staged   repo-relative paths that are added, copied, modified or renamed
 * @returns {{ name: string, bin: [string, string?], args: string[] }[]}
 */
export function preCommitSteps(staged) {
  const files = staged.filter((file) => !IGNORED.test(file))
  const pick = (pattern) => files.filter((file) => pattern.test(file))
  const steps = [
    {
      name: 'oxlint',
      bin: ['oxlint'],
      args: ['-c', '.oxlintrc.json', '--deny-warnings'],
      files: pick(TYPESCRIPT)
    },
    {
      name: 'eslint',
      bin: ['eslint'],
      args: ['--max-warnings', '0', '--no-warn-ignored'],
      files: pick(LINTABLE)
    },
    { name: 'prettier', bin: ['prettier'], args: ['--check'], files: pick(FORMATTED) },
    { name: 'naming debt', script: 'scripts/check-naming-debt.mjs', args: [], files: pick(LEGACY) }
  ]
  return [
    ...steps
      .filter((step) => step.files.length > 0)
      .map(({ files: targets, ...step }) => ({ ...step, args: [...step.args, ...targets] })),
    { name: 'js remaining', script: 'scripts/check-js-remaining.mjs', args: [] }
  ]
}

export const PRE_PUSH_STEPS = [
  { name: 'types', bin: ['vue-tsc'], args: ['-b'] },
  { name: 'architecture', script: 'scripts/check-architecture.mjs', args: [] },
  { name: 'unused code', script: 'scripts/check-unused.mjs', args: [] },
  { name: 'unit tests', bin: ['vitest'], args: ['run'] }
]
