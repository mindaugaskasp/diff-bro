import { describe, expect, it } from 'vitest'
import {
  type LanguageStatus,
  foundPrograms,
  hasProgramMenu,
  runButtonLabel,
  runDetails,
  shownVersion,
  stopAfterFrom,
  typedPathToUse
} from './rendererSubject'

const PYTHON: LanguageStatus = {
  isEnabled: true,
  path: '/usr/bin/python3',
  version: '3.11.2',
  candidates: [
    { path: '/opt/homebrew/bin/python3', version: '3.12.1' },
    { path: '/usr/bin/python3', version: '3.11.2' }
  ]
}

const scope = (firstLine: number, lastLine: number): unknown =>
  runDetails({ state: 'running', firstLine, lastLine })[0]

describe('what the pane says about a run', () => {
  it('counts the seconds while it runs', () => {
    expect(runDetails({ state: 'running' })).toEqual([
      { key: 'runner.pane.seconds', params: { seconds: 0 } }
    ])
    expect(runDetails({ state: 'running' }, 7)).toEqual([
      { key: 'runner.pane.seconds', params: { seconds: 7 } }
    ])
  })

  it.each([
    [{ reason: 'exit', code: 3, ms: 42 }, [{ key: 'runner.pane.exit', params: { code: 3 } }]],
    [
      { reason: 'timeout', stopAfterMinutes: 5, ms: 42 },
      [{ key: 'runner.pane.timeout', params: { minutes: 5 } }]
    ],
    [{ reason: 'output-limit', ms: 42 }, [{ key: 'runner.pane.outputLimit' }]],
    [{ reason: 'spawn-error', ms: 42 }, [{ key: 'runner.pane.couldNotStart' }]],
    [{ reason: 'stopped', ms: 42 }, []],
    [{ reason: 'constructor', ms: 42 }, []]
  ])('says how %j ended, then how long it took', (run, said) => {
    expect(runDetails({ state: 'failed', ...run })).toEqual([
      ...said,
      { key: 'runner.pane.ms', params: { ms: 42 } }
    ])
  })

  it('leaves the time out when there is none, and keeps a zero', () => {
    expect(runDetails({ state: 'stopped', reason: 'stopped' })).toEqual([])
    expect(runDetails({ state: 'finished', reason: 'exit', code: 0, ms: 0 })).toEqual([
      { key: 'runner.pane.exit', params: { code: 0 } },
      { key: 'runner.pane.ms', params: { ms: 0 } }
    ])
  })

  it('says first which lines a gutter run covered', () => {
    expect(scope(4, 4)).toEqual({ key: 'runner.pane.line', params: { n: 4 } })
    expect(scope(1, 4)).toEqual({ key: 'runner.pane.upToLine', params: { n: 4 } })
    expect(scope(2, 4)).toEqual({ key: 'runner.pane.lines', params: { from: 2, to: 4 } })
    expect(runDetails({ state: 'running', firstLine: null, lastLine: null })).toHaveLength(1)
  })

  it('labels the gutter button the same three ways', () => {
    expect(runButtonLabel({ firstLine: 1, lastLine: 1 })).toEqual({
      key: 'runner.runLine',
      params: { n: 1 }
    })
    expect(runButtonLabel({ firstLine: 1, lastLine: 6 })).toEqual({
      key: 'runner.runUpToLine',
      params: { n: 6 }
    })
    expect(runButtonLabel({ firstLine: 3, lastLine: 6 })).toEqual({
      key: 'runner.runLines',
      params: { from: 3, to: 6 }
    })
  })
})

describe('the field a program is typed into', () => {
  it('has nothing to send for an empty field or the program already in use', () => {
    expect(typedPathToUse('', PYTHON)).toBeNull()
    expect(typedPathToUse('   ', null)).toBeNull()
    expect(typedPathToUse(' /usr/bin/python3 ', PYTHON)).toBeNull()
  })

  it('sends a new path, trimmed, for main to check', () => {
    expect(typedPathToUse(' /opt/py/python3 ', PYTHON)).toBe('/opt/py/python3')
    expect(typedPathToUse('python3', null)).toBe('python3')
  })

  it('shows the version only while it holds the program in use', () => {
    expect(shownVersion('/usr/bin/python3', PYTHON)).toBe('3.11.2')
    expect(shownVersion('/usr/bin/python', PYTHON)).toBeNull()
    expect(shownVersion('', { isEnabled: false, path: null, version: null })).toBeNull()
    expect(shownVersion('', null)).toBeNull()
  })

  it('lists what main found by its row, the one in use marked', () => {
    expect(foundPrograms(PYTHON)).toEqual([
      { index: 0, path: '/opt/homebrew/bin/python3', version: '3.12.1', isCurrent: false },
      { index: 1, path: '/usr/bin/python3', version: '3.11.2', isCurrent: true }
    ])
    expect(foundPrograms(null)).toEqual([])
    expect(foundPrograms({ isEnabled: true, path: null, version: null })).toEqual([])
  })

  it('has a menu when something was found, or while the language is on and can look again', () => {
    expect(hasProgramMenu(PYTHON)).toBe(true)
    expect(hasProgramMenu({ ...PYTHON, isEnabled: false })).toBe(true)
    expect(hasProgramMenu({ isEnabled: true, path: null, version: null })).toBe(true)
    expect(
      hasProgramMenu({ isEnabled: false, path: '/bin/php', version: null, candidates: [] })
    ).toBe(false)
    expect(hasProgramMenu(null)).toBe(false)
  })
})

describe('the minutes typed into the stop-after field', () => {
  it.each([['-1'], ['1.5'], ['two'], [''], ['1441'], ['1e2'], ['0x10'], [null], [undefined]])(
    'are nothing main would take when they read %j',
    (typed) => {
      expect(stopAfterFrom(typed)).toBeNull()
    }
  )

  it.each([
    ['0', 0],
    [' 5 ', 5],
    ['1440', 1440],
    ['007', 7],
    [12, 12]
  ])('are whole minutes up to a day: %j', (typed, minutes) => {
    expect(stopAfterFrom(typed)).toBe(minutes)
  })
})
