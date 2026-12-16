// Mutation testing, run per module by hand (D18): `npm run mutate -- <glob>`.
// Never the dashboard reporter: it is the one path that sends anything out.
// MUTATE_SUITE=tests/Characterisation/<Name> scores that suite alone (module loop, step 3).
import type { PartialStrykerOptions } from '@stryker-mutator/api/core'

// The standards' floors: sealing and vault crypto 90, a main-process core 80.
// The longest matching prefix of the mutated glob wins; MUTATE_BREAK overrides.
const FLOORS: readonly (readonly [prefix: string, floor: number])[] = [
  ['src/Modules/Sharing/Infrastructure/Sealing', 90],
  ['src/Modules/Vault/Infrastructure', 90],
  ['src/Modules/Sharing', 80],
  ['src/Modules/Vault', 80],
  ['src/Modules/LAN/Infrastructure', 80],
  ['src/Modules/LAN/Application', 80]
]

function mutatedGlob(argv: readonly string[]): string {
  const flagAt = argv.indexOf('--mutate')
  return flagAt === -1 ? '' : (argv[flagAt + 1] ?? '')
}

function breakFloor(glob: string, override: string | undefined): number | null {
  if (override !== undefined && override !== '') return Number(override)
  const matching = FLOORS.filter(([prefix]) => glob.startsWith(prefix))
  const longest = matching.toSorted((first, second) => second[0].length - first[0].length)[0]
  return longest === undefined ? null : longest[1]
}

const OPTIONS: PartialStrykerOptions = {
  testRunner: 'vitest',
  vitest: { configFile: 'vitest.config.ts' },
  coverageAnalysis: 'perTest',
  reporters: ['clear-text', 'progress', 'json'],
  jsonReporter: { fileName: 'reports/mutation/mutation.json' },
  tempDirName: '.stryker-tmp',
  ignorePatterns: [
    'build',
    'dist',
    'coverage',
    'docs',
    'design',
    'e2e-failures',
    'e2e-shots',
    'test-results',
    'playwright-report',
    'seed-files',
    'reports',
    '.cache',
    '.claude'
  ],
  thresholds: {
    high: 90,
    low: 80,
    break: breakFloor(mutatedGlob(process.argv), process.env['MUTATE_BREAK'])
  }
}

export default OPTIONS
