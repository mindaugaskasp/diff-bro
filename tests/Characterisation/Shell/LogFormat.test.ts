import { describe, expect, it } from 'vitest'
import { capLog, dailyLogName, formatLogEntry, isLogFileName, staleLogFiles } from './mainSubject'

const STAMP = new Date('2026-07-23T10:20:30.000Z')
const HEAD = '[2026-07-23T10:20:30.000Z]'

const entry = (index: number): string => `[t${String(index)}] msg${String(index)}\n`

const headOf = (text: string): string => text.split('\n')[0] ?? ''

describe('formatLogEntry', () => {
  it('formats a one-line, timestamped, source-tagged head with an indented stack', () => {
    const out = formatLogEntry(
      { source: 'renderer', message: 'Boom happened', stack: 'Error: Boom\n at foo (a.js:1)' },
      STAMP
    )
    expect(out).toMatch(/^\[2026-07-23T10:20:30\.000Z\] \[renderer\] Boom happened\n/)
    expect(out).toContain('\n    Error: Boom')
    expect(out.endsWith('\n')).toBe(true)
  })

  it('collapses newlines in the message so entries stay greppable', () => {
    const out = formatLogEntry({ message: 'line one\nline two' }, STAMP)
    expect(headOf(out)).toBe('[2026-07-23T10:20:30.000Z] [app] line one line two')
  })

  it('truncates an enormous message and stack instead of rejecting them', () => {
    const out = formatLogEntry({ message: 'x'.repeat(10_000), stack: 'y'.repeat(50_000) }, STAMP)
    expect(out).toContain('…(truncated)')
    expect(out.length).toBeLessThan(25_000)
  })

  it('includes context and env when present', () => {
    const out = formatLogEntry(
      { message: 'm', context: 'window.onerror', appVersion: '0.1.0', platform: 'darwin' },
      STAMP
    )
    expect(out).toContain('context: window.onerror')
    expect(out).toContain('env: 0.1.0 darwin')
  })
})

describe('formatLogEntry — the caps and the layout', () => {
  it('keeps a message of 4000 characters and cuts one longer', () => {
    expect(headOf(formatLogEntry({ message: 'x'.repeat(4000) }, STAMP))).toBe(
      `${HEAD} [app] ${'x'.repeat(4000)}`
    )
    expect(headOf(formatLogEntry({ message: 'x'.repeat(4001) }, STAMP))).toBe(
      `${HEAD} [app] ${'x'.repeat(4000)}…(truncated)`
    )
  })

  it('cuts a source past 40 characters', () => {
    expect(headOf(formatLogEntry({ source: 's'.repeat(41), message: 'm' }, STAMP))).toBe(
      `${HEAD} [${'s'.repeat(40)}…(truncated)] m`
    )
  })

  it('cuts a context past 1000 characters', () => {
    const out = formatLogEntry({ message: 'm', context: 'c'.repeat(1001) }, STAMP)
    expect(out.split('\n')[1]).toBe(`  context: ${'c'.repeat(1000)}…(truncated)`)
  })

  it('cuts a stack past 16000 characters on a line of its own', () => {
    const out = formatLogEntry({ message: 'm', stack: 'y'.repeat(16_001) }, STAMP)
    expect(out).toBe(`${HEAD} [app] m\n    ${'y'.repeat(16_000)}\n    …(truncated)\n`)
  })

  it('indents every stack line, so none can pose as the head of an entry', () => {
    const out = formatLogEntry(
      { message: 'm', stack: 'Error\n[2026-01-01T00:00:00.000Z] [main] x' },
      STAMP
    )
    expect(out).toBe(`${HEAD} [app] m\n    Error\n    [2026-01-01T00:00:00.000Z] [main] x\n`)
  })

  it('writes env from whichever of version and platform is there', () => {
    expect(formatLogEntry({ message: 'm', appVersion: '0.1.0' }, STAMP)).toContain('  env: 0.1.0\n')
    expect(formatLogEntry({ message: 'm', platform: 'darwin' }, STAMP)).toContain('  env: darwin\n')
  })

  it('writes a bare head for an empty record', () => {
    expect(formatLogEntry(undefined, STAMP)).toBe(`${HEAD} [app] \n`)
  })

  it('tags only the info level', () => {
    expect(formatLogEntry({ level: 'error', message: 'm' }, STAMP)).toBe(`${HEAD} [app] m\n`)
    expect(formatLogEntry({ level: 'warn', message: 'm' }, STAMP)).toBe(`${HEAD} [app] m\n`)
  })
})

describe('dailyLogName / isLogFileName', () => {
  it('names one file per calendar day', () => {
    expect(dailyLogName(new Date(2026, 6, 5))).toBe('diffbro-2026-07-05.log')
  })

  it('recognises its own files and rejects others', () => {
    expect(isLogFileName('diffbro-2026-07-05.log')).toBe(true)
    expect(isLogFileName('vault.key')).toBe(false)
    expect(isLogFileName('diffbro-2026-07-05.txt')).toBe(false)
  })

  it('names today’s file when given no date', () => {
    expect(dailyLogName()).toMatch(/^diffbro-\d{4}-\d{2}-\d{2}\.log$/)
  })

  it('recognises by prefix and suffix alone', () => {
    expect(isLogFileName('diffbro-.log')).toBe(true)
    expect(isLogFileName('diffbro-anything.log')).toBe(true)
    expect(isLogFileName('Diffbro-2026-07-05.log')).toBe(false)
  })

  it('rejects a name that is not a string', () => {
    for (const name of [null, undefined, 42, ['diffbro-2026-07-05.log']]) {
      expect(isLogFileName(name)).toBe(false)
    }
  })
})

describe('capLog', () => {
  it('appends when under the cap', () => {
    expect(capLog(entry(1), entry(2), 1000)).toBe(entry(1) + entry(2))
  })

  it('drops whole oldest entries to fit, never splitting one', () => {
    const existing = entry(1) + entry(2) + entry(3)
    const out = capLog(existing, entry(4), entry(1).length * 2 + 1)
    expect(out).not.toContain('msg1')
    expect(out).toContain('msg4')
    expect(out.startsWith('[')).toBe(true)
  })

  it('keeps a single oversized entry rather than emptying the file', () => {
    const big = `[t] ${'z'.repeat(100)}\n`
    expect(capLog('', big, 10)).toBe(big)
  })
})

describe('capLog — the edges', () => {
  it('starts a missing file with the entry', () => {
    expect(capLog(null, entry(1), 100)).toBe(entry(1))
    expect(capLog(undefined, entry(1), 100)).toBe(entry(1))
  })

  it('keeps everything that lands exactly on the cap', () => {
    const both = entry(1) + entry(2)
    expect(capLog(entry(1), entry(2), both.length)).toBe(both)
  })

  it('keeps the entry alone once it fills the cap by itself', () => {
    expect(capLog(entry(1), entry(2), entry(2).length)).toBe(entry(2))
  })

  it('goes past the cap when the file holds no entry boundary to cut at', () => {
    const headless = 'z'.repeat(30)
    expect(capLog(headless, entry(2), 20)).toBe(headless + entry(2))
  })
})

describe('staleLogFiles', () => {
  it('returns the oldest daily files beyond the retention window', () => {
    const names = [
      'diffbro-2026-07-20.log',
      'diffbro-2026-07-21.log',
      'diffbro-2026-07-22.log',
      'diffbro-2026-07-23.log',
      'other.txt'
    ]
    expect(staleLogFiles(names, 2)).toEqual(['diffbro-2026-07-20.log', 'diffbro-2026-07-21.log'])
  })

  it('keeps everything when within the window and never touches non-log files', () => {
    expect(staleLogFiles(['diffbro-2026-07-23.log', 'vault.key'], 7)).toEqual([])
  })

  it('keeps seven days by default, whatever order the names arrive in', () => {
    const names = [9, 3, 1, 5, 7, 2, 8, 4, 6].map((day) => `diffbro-2026-07-0${String(day)}.log`)
    expect(staleLogFiles(names)).toEqual(['diffbro-2026-07-01.log', 'diffbro-2026-07-02.log'])
  })

  it('leaves the names it was given in their order', () => {
    const names = ['diffbro-2026-07-02.log', 'diffbro-2026-07-01.log']
    staleLogFiles(names, 1)
    expect(names).toEqual(['diffbro-2026-07-02.log', 'diffbro-2026-07-01.log'])
  })
})

describe('levels', () => {
  it('tags an informational record, so a reader can tell it from a failure', () => {
    const stamp = new Date('2026-11-17T10:00:00.000Z')
    expect(
      formatLogEntry({ source: 'quicklook', level: 'info', message: 'launcher reveal' }, stamp)
    ).toBe('[2026-11-17T10:00:00.000Z] [quicklook] [info] launcher reveal\n')
    expect(formatLogEntry({ source: 'main', message: 'boom' }, stamp)).toBe(
      '[2026-11-17T10:00:00.000Z] [main] boom\n'
    )
  })
})
