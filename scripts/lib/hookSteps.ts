// What the hooks run, kept apart from running it so the file selection is tested.
interface BinStep {
  readonly name: string
  readonly bin: readonly [string, string?]
  readonly args: readonly string[]
}

interface ScriptStep {
  readonly name: string
  readonly script: string
  readonly args: readonly string[]
}

export type Step = BinStep | ScriptStep

interface StagedStep extends BinStep {
  readonly files: readonly string[]
}

const LINTABLE = /\.(js|mjs|cjs|jsx|ts|mts|vue)$/
const TYPESCRIPT = /\.m?ts$|^src\/.*\.vue$/
// The scope of `npm run format`; anything else has never been held to Prettier.
const FORMATTED =
  /^(src\/.*\.(ts|vue|css)|tests\/.*\.ts|eslint-rules\/.*\.ts|scripts\/.*\.ts|[^/]+\.m?ts)$/
const IGNORED = /^(build|dist|node_modules|\.claude|test-results|playwright-report|e2e-failures)\//

const MINIMUM_MAJOR = 22
const MINIMUM_MINOR = 18

// Git hands a hook GIT_DIR and friends (in a worktree, always); a step that runs
// git, such as the Merge tests, would otherwise commit into this repository.
export function stepEnv(inherited: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  return Object.fromEntries(Object.entries(inherited).filter(([name]) => !name.startsWith('GIT_')))
}

export function isSupportedNode(version: string): boolean {
  const [major = 0, minor = 0] = version.split('.').map(Number)
  return major > MINIMUM_MAJOR || (major === MINIMUM_MAJOR && minor >= MINIMUM_MINOR)
}

export function preCommitSteps(staged: readonly string[]): BinStep[] {
  const files = staged.filter((file) => !IGNORED.test(file))
  const pick = (pattern: RegExp): string[] => files.filter((file) => pattern.test(file))
  const steps: StagedStep[] = [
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
    { name: 'prettier', bin: ['prettier'], args: ['--check'], files: pick(FORMATTED) }
  ]
  return steps
    .filter((step) => step.files.length > 0)
    .map(({ files: targets, ...step }) => ({ ...step, args: [...step.args, ...targets] }))
}

export const PRE_PUSH_STEPS: readonly Step[] = [
  { name: 'types', bin: ['vue-tsc'], args: ['-b'] },
  { name: 'architecture', script: 'scripts/checkArchitecture.ts', args: [] },
  { name: 'unused code', script: 'scripts/checkUnused.ts', args: [] },
  { name: 'unit tests', bin: ['vitest'], args: ['run'] }
]
