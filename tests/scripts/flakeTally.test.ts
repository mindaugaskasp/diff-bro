import { describe, expect, it } from 'vitest'
import { flakeMarkdown, flakeTally } from '../../scripts/lib/flakeTally.ts'

const spec = (title: string, statuses: readonly string[]): object => ({
  title,
  file: 'Modules/Snippets/file.spec.ts',
  line: 12,
  tests: statuses.map((status) => ({ results: [{ status }] }))
})

describe('flakeTally', () => {
  it('counts each spec across its repeats, nested suites included, most failing first', () => {
    const report = {
      suites: [
        {
          specs: [spec('saves', ['passed', 'failed', 'passed'])],
          suites: [{ specs: [spec('exports', ['timedOut', 'failed', 'passed'])] }]
        },
        { specs: [spec('always green', ['passed', 'passed', 'passed'])] }
      ]
    }
    expect(flakeTally(report)).toEqual([
      { name: 'Modules/Snippets/file.spec.ts:12 › exports', runs: 3, failures: 2 },
      { name: 'Modules/Snippets/file.spec.ts:12 › saves', runs: 3, failures: 1 }
    ])
  })

  it('leaves skipped runs out, and reads a report with missing parts as having no failures', () => {
    expect(flakeTally({ suites: [{ specs: [spec('skipped', ['skipped'])] }] })).toEqual([])
    expect(flakeTally({ suites: [{ specs: [{ tests: [{}] }] }] })).toEqual([])
    expect(flakeTally({})).toEqual([])
  })

  it('names a spec with no file, line or title by placeholders', () => {
    expect(
      flakeTally({ suites: [{ specs: [{ tests: [{ results: [{ status: 'failed' }] }] }] }] })
    ).toEqual([{ name: '?:0 › ?', runs: 1, failures: 1 }])
  })
})

describe('flakeMarkdown', () => {
  it('says so when nothing failed', () => {
    expect(flakeMarkdown([])).toBe('### Nightly e2e: every spec passed every repeat\n')
  })

  it('tables what failed', () => {
    expect(flakeMarkdown([{ name: 'a.spec.ts:1 › x', runs: 3, failures: 1 }])).toBe(
      '### Nightly e2e: failed at least once\n\n| spec | failed |\n| --- | --- |\n| a.spec.ts:1 › x | 1 of 3 |\n'
    )
  })
})
