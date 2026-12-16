export interface CheckRun {
  readonly name: string
  readonly conclusion: string | null
}

export interface ReleaseVerdict {
  readonly isVerified: boolean
  readonly why: string
}

const OURS = /^(check|packaged|e2e)\b/
// Every part of ci.yml's check matrix by name: one missing part is untested code.
const REQUIRED = [
  'check (ubuntu, guards)',
  'check (ubuntu, tests)',
  'check (windows, guards)',
  'check (windows, tests 1/2)',
  'check (windows, tests 2/2)',
  'packaged',
  'e2e ('
]

// Judges CI on the tagged commit itself, so nothing is assumed about how it was merged.
export function releaseVerdict(checkRuns: readonly CheckRun[]): ReleaseVerdict {
  const ours = checkRuns.filter((run) => OURS.test(run.name))
  const missing = REQUIRED.filter((prefix) => !ours.some((run) => run.name.startsWith(prefix)))
  if (missing.length > 0) return { isVerified: false, why: `CI did not run: ${missing.join(', ')}` }
  const notGreen = ours.filter((run) => run.conclusion !== 'success').map((run) => run.name)
  if (notGreen.length > 0) return { isVerified: false, why: `not green: ${notGreen.join(', ')}` }
  return { isVerified: true, why: `CI passed ${String(ours.length)} jobs on this commit` }
}
