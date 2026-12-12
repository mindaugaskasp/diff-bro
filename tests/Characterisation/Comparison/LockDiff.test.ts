import { describe, expect, it } from 'vitest'
import { lockDiff, lockWith, semverStep } from './lockSubject'

const moves = (left: readonly string[], right: readonly string[]): string[] =>
  lockDiff(lockWith(left), lockWith(right)).rows.map(
    (row) => `${row.name} ${row.status} ${row.from}>${row.to} ${row.step}`
  )

const isRelicensed = (left: string, right: string): boolean =>
  lockDiff(lockWith([left]), lockWith([right])).rows[0]?.isLicenseChanged ?? false

describe('the step between two versions', () => {
  it('is named by the first part that differs', () => {
    expect(semverStep('1.2.3', '2.0.0')).toBe('major')
    expect(semverStep('1.2.3', '1.3.0')).toBe('minor')
    expect(semverStep('1.2.3', '1.2.4')).toBe('patch')
    expect(semverStep('1.2.3', '1.2.3')).toBe('same')
  })

  it('is the same step going back', () => {
    expect(semverStep('2.0.0', '1.9.9')).toBe('major')
    expect(semverStep('1.3.0', '1.2.9')).toBe('minor')
  })

  it('is major for a minor below 1.0.0, where the minor is the breaking position', () => {
    expect(semverStep('0.4.1', '0.5.0')).toBe('major')
    expect(semverStep('0.4.1', '0.4.2')).toBe('patch')
  })

  it('ignores a leading v, a prerelease tag and build metadata, and takes a missing patch as zero', () => {
    expect(semverStep('v1.2.3', '1.2.3-beta.1')).toBe('same')
    expect(semverStep('1.2.3+build.5', '1.2.4')).toBe('patch')
    expect(semverStep('1.2', '1.2.0')).toBe('same')
    expect(semverStep(' V1.2.3 ', '1.2.3.9')).toBe('same')
  })

  it('is unknown for what is not a version', () => {
    for (const odd of ['dev-main', '1', '1.x.0', '-1.0.0', '', null, undefined]) {
      expect(semverStep(odd, '1.0.0')).toBe('unknown')
      expect(semverStep('1.0.0', odd)).toBe('unknown')
    }
  })
})

describe('what moved between two lockfiles', () => {
  it('is nothing when both sides hold the same set', () => {
    const same = ['vue@3.4.21', 'pinia@2.1.7']
    expect(lockDiff(lockWith(same), lockWith(same.toReversed()))).toEqual({
      rows: [],
      stats: { added: 0, removed: 0, bumped: 0, downgraded: 0 },
      directCount: 0,
      hasDirectSplit: true,
      isIdentical: true
    })
  })

  it('names each move, with the step of a bump or a downgrade', () => {
    const told = lockDiff(
      lockWith(['gone@1.0.0', 'up@1.0.0', 'down@2.1.0', 'stays@1.0.0']),
      lockWith(['new@1.0.0', 'up@1.1.0', 'down@2.0.5', 'stays@1.0.0'])
    )
    expect(
      told.rows.map((row) => `${row.name} ${row.status} ${row.from}>${row.to} ${row.step}`)
    ).toEqual([
      'down downgraded 2.1.0>2.0.5 minor',
      'gone removed 1.0.0> unknown',
      'new added >1.0.0 unknown',
      'up bumped 1.0.0>1.1.0 minor'
    ])
    expect(told.stats).toEqual({ added: 1, removed: 1, bumped: 1, downgraded: 1 })
    expect(told.isIdentical).toBe(false)
  })

  it('compares versions as numbers, so 1.10.0 is not older than 1.9.0', () => {
    expect(moves(['a@1.9.0'], ['a@1.10.0'])).toEqual(['a bumped 1.9.0>1.10.0 minor'])
    expect(moves(['a@1.10.0'], ['a@1.9.0'])).toEqual(['a downgraded 1.10.0>1.9.0 minor'])
    expect(moves(['a@1.2.3'], ['a@1.2.2'])).toEqual(['a downgraded 1.2.3>1.2.2 patch'])
  })

  it('calls a move between versions it cannot read a bump', () => {
    expect(moves(['a@dev-main'], ['a@dev-next'])).toEqual(['a bumped dev-main>dev-next unknown'])
  })

  it('leaves a version both sides hold out, and pairs the rest in version order', () => {
    expect(moves(['a@1.0.0', 'a@2.0.0'], ['a@1.0.0', 'a@2.1.0'])).toEqual([
      'a bumped 2.0.0>2.1.0 minor'
    ])
    expect(moves(['a@1.9.0', 'a@1.10.0'], ['a@1.9.1', 'a@1.10.1'])).toEqual([
      'a bumped 1.9.0>1.9.1 patch',
      'a bumped 1.10.0>1.10.1 patch'
    ])
  })

  it('says a version arriving beside one that stays was added, and one leaving was removed', () => {
    expect(moves(['a@1.0.0'], ['a@1.0.0', 'a@2.0.0'])).toEqual(['a added >2.0.0 unknown'])
    expect(moves(['a@1.0.0', 'a@2.0.0', 'a@3.0.0'], ['a@1.5.0'])).toEqual([
      'a removed 2.0.0> unknown',
      'a removed 3.0.0> unknown',
      'a bumped 1.0.0>1.5.0 minor'
    ])
  })

  it('puts what was asked for first, then orders by name', () => {
    const told = lockDiff(
      lockWith(['zeta@1.0.0 direct', 'alpha@1.0.0', 'mid@1.0.0 direct']),
      lockWith(['zeta@1.1.0 direct', 'alpha@1.1.0', 'mid@1.1.0 direct'])
    )
    expect(told.rows.map((row) => row.name)).toEqual(['mid', 'zeta', 'alpha'])
    expect(told.directCount).toBe(2)
  })

  it('describes a row by the side that survives: what the package is now, or was when it went', () => {
    const told = lockDiff(
      lockWith(['a@1.0.0 dev MIT', 'gone@1.0.0 direct dev ISC']),
      lockWith(['a@1.1.0 direct Apache-2.0'])
    )
    expect(told.rows).toEqual([
      {
        name: 'a',
        status: 'bumped',
        from: '1.0.0',
        to: '1.1.0',
        step: 'minor',
        isDirect: true,
        isDev: false,
        license: 'Apache-2.0',
        isLicenseChanged: true
      },
      {
        name: 'gone',
        status: 'removed',
        from: '1.0.0',
        to: '',
        step: 'unknown',
        isDirect: true,
        isDev: true,
        license: 'ISC',
        isLicenseChanged: false
      }
    ])
  })

  it('says a licence changed only where both sides stated one', () => {
    expect(isRelicensed('a@1.0.0 MIT', 'a@1.1.0 MIT')).toBe(false)
    expect(isRelicensed('a@1.0.0', 'a@1.1.0 MIT')).toBe(false)
    expect(isRelicensed('a@1.0.0 MIT', 'a@1.1.0')).toBe(false)
  })

  it('claims the direct split only where both sides recorded it', () => {
    const [known, unknown] = [lockWith(['a@1.0.0']), lockWith(['a@1.1.0'], false)]
    expect(lockDiff(known, unknown).hasDirectSplit).toBe(false)
    expect(lockDiff(unknown, known).hasDirectSplit).toBe(false)
  })

  it('reads a missing side as holding nothing', () => {
    expect(lockDiff(null, lockWith(['a@1.0.0']))).toMatchObject({
      rows: [{ name: 'a', status: 'added' }],
      hasDirectSplit: false
    })
    expect(lockDiff(null, null)).toMatchObject({ rows: [], isIdentical: true })
  })
})
