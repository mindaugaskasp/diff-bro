import { describe, expect, it } from 'vitest'
import { checkRunsOf, releaseVerdict, runStatuses } from '../../scripts/lib/releaseVerified.ts'

interface CheckRun {
  readonly name: string
  readonly conclusion: string | null
}

const green = (...names: string[]): CheckRun[] =>
  names.map((name) => ({ name, conclusion: 'success' }))
const FULL = green(
  'check (ubuntu, guards)',
  'check (ubuntu, tests)',
  'check (windows, guards)',
  'check (windows, tests 1/2)',
  'check (windows, tests 2/2)',
  'packaged',
  'e2e-build',
  'e2e (1)',
  'e2e (2)'
)
const without = (name: string): CheckRun[] => FULL.filter((run) => run.name !== name)

describe('releaseVerdict', () => {
  it('reuses CI that passed every job on the tagged commit', () => {
    expect(releaseVerdict(FULL).isVerified).toBe(true)
  })

  it('retests when any job failed, was skipped, cancelled or never finished', () => {
    for (const conclusion of ['failure', 'skipped', 'cancelled', null]) {
      expect(releaseVerdict([...FULL, { name: 'e2e (3)', conclusion }]).isVerified).toBe(false)
    }
  })

  it('retests a commit CI never fully ran on, such as a direct push', () => {
    expect(releaseVerdict([]).isVerified).toBe(false)
    expect(releaseVerdict(FULL.filter((run) => !run.name.startsWith('e2e'))).isVerified).toBe(false)
    expect(releaseVerdict(without('check (windows, guards)')).isVerified).toBe(false)
  })

  it('retests when any one part of check is missing, not only a whole platform', () => {
    for (const part of FULL.filter((run) => run.name.startsWith('check'))) {
      expect(releaseVerdict(without(part.name)).isVerified).toBe(false)
    }
  })

  it('retests when the packaged-app job is missing, so a broken package is never reused', () => {
    expect(releaseVerdict(without('packaged')).isVerified).toBe(false)
  })

  it('ignores check runs from other workflows', () => {
    expect(releaseVerdict([...FULL, { name: 'CodeQL', conclusion: 'neutral' }]).isVerified).toBe(
      true
    )
  })
})

describe('what GitHub answered', () => {
  it('reads the status of every CI run', () => {
    expect(runStatuses({ workflow_runs: [{ status: 'completed' }, { status: 'queued' }] })).toEqual(
      ['completed', 'queued']
    )
    expect(runStatuses({ workflow_runs: [] })).toEqual([])
  })

  it('reads each check run, a pending one with no conclusion yet', () => {
    const body = {
      check_runs: [
        { name: 'packaged', conclusion: 'success', id: 1 },
        { name: 'e2e (1)', conclusion: null }
      ]
    }
    expect(checkRunsOf(body)).toEqual([
      { name: 'packaged', conclusion: 'success' },
      { name: 'e2e (1)', conclusion: null }
    ])
  })

  it('refuses an answer of another shape rather than reading it as no runs', () => {
    for (const body of [null, 'Not Found', {}, { workflow_runs: {} }, { workflow_runs: [{}] }]) {
      expect(() => runStatuses(body)).toThrow()
    }
    for (const run of [null, {}, { name: 'packaged' }, { name: 1, conclusion: null }]) {
      expect(() => checkRunsOf({ check_runs: [run] })).toThrow()
    }
    expect(() => checkRunsOf({ check_runs: [{ name: 'packaged', conclusion: 0 }] })).toThrow()
    expect(() => checkRunsOf({ message: 'Bad credentials' })).toThrow()
  })
})
