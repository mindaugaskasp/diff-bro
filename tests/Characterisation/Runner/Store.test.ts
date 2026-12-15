import { beforeEach, describe, expect, it } from 'vitest'
import {
  type Main,
  type Outcome,
  type RunnerStore,
  installMain,
  runnerStore
} from './rendererSubject'

const OFF = { isEnabled: false, path: null, version: null }
const PHP = { isEnabled: true, path: '/bin/php', version: '8.3.6' }
const ENABLED = { kind: 'status', status: { php: PHP, python: OFF } } as const
const STARTED = { kind: 'started', runId: 'r1', version: '8.3.6', stopAfterMinutes: 5 } as const

let main: Main
let store: RunnerStore

beforeEach(() => {
  main = installMain()
  main.status = { php: OFF, python: OFF }
  store = runnerStore()
})

// An answer main gives later, when the suite says.
function laterAnswer(): { promise: Promise<Outcome>; answer: (outcome: Outcome) => void } {
  const waiting: { settle?: (outcome: Outcome) => void } = {}
  const promise = new Promise<Outcome>((resolve) => {
    waiting.settle = resolve
  })
  return { promise, answer: (outcome) => waiting.settle?.(outcome) }
}

const start = (key = 'tab'): Promise<void> =>
  store.start(key, { language: 'php', code: 'x', snippetId: 'mine' })

describe('the languages, as the window holds them', () => {
  it('are what main holds, and off before it has answered', async () => {
    expect(store.languageOf('php')).toBeNull()
    expect(store.isEnabled('php')).toBe(false)
    await store.load()
    expect(store.languageOf('php')).toEqual(OFF)
    main.status = { php: PHP, python: OFF }
    await store.load()
    expect(store.isEnabled('php')).toBe(true)
    expect(store.isEnabled('python')).toBe(false)
    expect(store.isEnabled('shell')).toBe(false)
  })

  it.each([
    ['enable', (): Promise<void> => store.enable('php'), ['enable', 'php']],
    ['browse', (): Promise<void> => store.browse('php'), ['browse', 'php']],
    ['choose', (): Promise<void> => store.choose('php', 1), ['choose', 'php', 1]],
    [
      'usePath',
      (): Promise<void> => store.usePath('php', '/bin/php'),
      ['usePath', 'php', '/bin/php']
    ],
    ['findAgain', (): Promise<void> => store.findAgain('php'), ['findAgain', 'php']],
    ['disable', (): Promise<void> => store.disable('php'), ['disable', 'php']],
    ['setStopAfter', (): Promise<void> => store.setStopAfter('php', 0), ['setStopAfter', 'php', 0]]
  ])(
    'take the status main answers to %s, asked with nothing more than it needs',
    async (name, act, asked) => {
      main.answers[name] = ENABLED
      await act()
      expect(main.asked).toEqual([asked])
      expect(store.languageOf('php')).toEqual(PHP)
      expect(store.errorFor('php')).toBeNull()
    }
  )

  it('stay as they were when the user cancels, which is no error', async () => {
    await store.load()
    main.answers['enable'] = { kind: 'canceled' }
    await store.enable('php')
    expect(store.languageOf('php')).toEqual(OFF)
    expect(store.errorFor('php')).toBeNull()
  })

  it('remember why main turned a program down, for that language alone, until the next try', async () => {
    main.answers['browse'] = { kind: 'refused', reason: 'not-that-language' }
    await store.browse('python')
    expect(store.errorFor('python')).toBe('not-that-language')
    expect(store.errorFor('php')).toBeNull()
    main.answers['browse'] = ENABLED
    await store.browse('python')
    expect(store.errorFor('python')).toBeNull()
  })

  it('keep a status that comes with a problem, and show both', async () => {
    main.answers['findAgain'] = { ...ENABLED, problem: 'none-found' }
    await store.findAgain('php')
    expect(store.languageOf('php')).toEqual(PHP)
    expect(store.errorFor('php')).toBe('none-found')
  })

  it('say when enabling found another program, for that language, until the next answer', async () => {
    main.answers['enable'] = { ...ENABLED, notice: 'redetected' }
    main.answers['disable'] = { kind: 'status', status: { php: OFF, python: OFF } }
    await store.enable('php')
    expect(store.noticeFor('php')).toBe('redetected')
    expect(store.noticeFor('python')).toBeNull()
    await store.disable('php')
    expect(store.noticeFor('php')).toBeNull()
  })
})

describe('a run, as the window holds it', () => {
  beforeEach(() => {
    main.answers['start'] = STARTED
  })

  it('is asked of main with a language and code, never the line it came from', async () => {
    await store.start('tab', {
      language: 'php',
      code: 'x',
      snippetId: null,
      line: 4,
      firstLine: 1,
      lastLine: 6
    })
    expect(main.asked).toEqual([
      ['start', { key: 'tab', language: 'php', code: 'x', snippetId: null }]
    ])
    expect(store.runFor('tab')).toMatchObject({
      state: 'running',
      runId: 'r1',
      version: '8.3.6',
      stopAfterMinutes: 5,
      line: 4,
      firstLine: 1,
      lastLine: 6
    })
  })

  it('shows as running before main has answered, and keeps output that arrives first', async () => {
    const later = laterAnswer()
    main.answers['start'] = later.promise
    const starting = start()
    expect(store.runFor('tab')).toMatchObject({ state: 'running', runId: null, blocks: [] })
    main.sendOutput({ key: 'tab', runId: 'r1', stream: 'out', text: 'early' })
    later.answer(STARTED)
    await starting
    expect(store.outputText('tab')).toBe('early')
  })

  it('listens for reports once, however many runs there are', async () => {
    await start()
    await start('other')
    expect(main.listenings).toBe(1)
  })

  it('joins output of one stream, keeps streams apart, and ignores another run or tab', async () => {
    await start()
    main.sendOutput({ key: 'tab', runId: 'r1', stream: 'out', text: 'a' })
    main.sendOutput({ key: 'tab', runId: 'r1', stream: 'out', text: 'b' })
    main.sendOutput({ key: 'tab', runId: 'r1', stream: 'err', text: 'c' })
    main.sendOutput({ key: 'tab', runId: 'older', stream: 'out', text: 'stale' })
    main.sendOutput({ key: 'elsewhere', runId: 'r1', stream: 'out', text: 'lost' })
    main.sendExit({ key: 'tab', runId: 'older', reason: 'stopped' })
    expect(store.runFor('tab')).toMatchObject({
      state: 'running',
      blocks: [
        { stream: 'out', text: 'ab' },
        { stream: 'err', text: 'c' }
      ]
    })
    expect(store.outputText('tab')).toBe('abc')
    expect(store.outputText('elsewhere')).toBe('')
  })

  it.each([
    [{ reason: 'exit', code: 0 }, 'finished'],
    [{ reason: 'exit', code: 255 }, 'failed'],
    [{ reason: 'exit', code: null }, 'failed'],
    [{ reason: 'timeout', code: null }, 'failed'],
    [{ reason: 'output-limit', code: null }, 'failed'],
    [{ reason: 'spawn-error', code: null }, 'failed'],
    [{ reason: 'stopped', code: null }, 'stopped'],
    [{ reason: 'stopped', code: 0 }, 'stopped']
  ])('ends as %j: %s', async (exit, state) => {
    await start()
    main.sendExit({ key: 'tab', runId: 'r1', ms: 42, ...exit })
    expect(store.runFor('tab')).toMatchObject({ state, ...exit, ms: 42 })
  })

  it('shows nothing when the user cancels or main refuses', async () => {
    main.answers['start'] = { kind: 'canceled' }
    await start()
    expect(store.runFor('tab')).toBeNull()
    main.answers['start'] = { kind: 'refused', reason: 'not-enabled' }
    await start()
    expect(store.runFor('tab')).toBeNull()
  })

  it('shows why main would not run a command, as a run that failed', async () => {
    main.answers['start'] = { kind: 'refused', reason: 'bad-command', message: 'No pipes.' }
    await start()
    expect(store.runFor('tab')).toMatchObject({
      state: 'failed',
      blocks: [{ stream: 'err', text: 'No pipes.' }]
    })
  })

  it('stops through main by the id of the run, only while it runs, and closing stops it too', async () => {
    await start()
    store.stop('tab')
    store.stop('no-such-tab')
    expect(main.asked.slice(1)).toEqual([['stop', 'r1']])
    main.sendExit({ key: 'tab', runId: 'r1', reason: 'exit', code: 0 })
    store.stop('tab')
    store.close('tab')
    expect(main.asked.slice(1)).toEqual([['stop', 'r1']])
    expect(store.runFor('tab')).toBeNull()
  })

  it('stops the run still going in a tab before starting another there', async () => {
    await start()
    main.answers['start'] = { ...STARTED, runId: 'r2' }
    await start()
    expect(main.asked.map((asked) => asked[0])).toEqual(['start', 'stop', 'start'])
    expect(store.runFor('tab')).toMatchObject({ runId: 'r2', state: 'running' })
  })

  // Main answers after its first-run dialog: a Stop or a close may already have come.
  it('stops a run that was asked to stop, or whose pane closed, before main had answered', async () => {
    const stopped = laterAnswer()
    main.answers['start'] = stopped.promise
    const first = start()
    store.stop('tab')
    expect(main.asked.some((asked) => asked[0] === 'stop')).toBe(false)
    stopped.answer({ ...STARTED, runId: 'late' })
    await first
    expect(main.asked.at(-1)).toEqual(['stop', 'late'])
    expect(store.runFor('tab')).toMatchObject({ runId: 'late' })

    const closed = laterAnswer()
    main.answers['start'] = closed.promise
    const second = start('other')
    store.close('other')
    closed.answer({ ...STARTED, runId: 'later' })
    await second
    expect(main.asked.at(-1)).toEqual(['stop', 'later'])
    expect(store.runFor('other')).toBeNull()
  })

  it('clears the output and keeps the pane', async () => {
    await start()
    main.sendOutput({ key: 'tab', runId: 'r1', stream: 'out', text: 'a' })
    store.clear('tab')
    store.clear('no-such-tab')
    expect(store.outputText('tab')).toBe('')
    expect(store.runFor('tab')).toMatchObject({ state: 'running' })
  })
})
