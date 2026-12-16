// Mutation testing, run per module by hand (D18): `npm run mutate -- <glob>`.
// Never the dashboard reporter: it is the one path that sends anything out.
// MUTATE_SUITE=tests/Characterisation/<Name> scores that suite alone (module loop, step 3).
import type { PartialStrykerOptions } from '@stryker-mutator/api/core'

const OPTIONS: PartialStrykerOptions = {
  testRunner: 'vitest',
  vitest: { configFile: 'vitest.config.ts' },
  coverageAnalysis: 'perTest',
  reporters: ['clear-text', 'progress'],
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
    '.cache',
    '.claude'
  ],
  // Each module's iteration sets `break` to the score it reached.
  thresholds: { high: 90, low: 80, break: null }
}

export default OPTIONS
