import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick, ref } from 'vue'
import {
  type LanguageStatus,
  type Main,
  type RunnerStore,
  type SnippetTab,
  committedMinutes,
  installMain,
  programField,
  runGutter,
  runnerStore,
  snippetRun
} from './rendererSubject'

const SCRIPT = ['# totals', 'for x in [1, 2]:', '    print(x)', 'print("end")'].join('\n')
const ENABLED = { isEnabled: true, path: '/bin/x', version: '1.2.3' }
const OFF = { isEnabled: false, path: null, version: null }

let main: Main
let store: RunnerStore

beforeEach(() => {
  main = installMain()
  main.status = { python: ENABLED, php: OFF, curl: ENABLED }
  main.answers['start'] = { kind: 'started', runId: 'r1' }
  store = runnerStore()
})

afterEach(() => {
  vi.useRealTimers()
})

const tab = (changes: Partial<SnippetTab> = {}): SnippetTab => ({
  tabId: 'tab',
  language: ref('python'),
  content: ref(SCRIPT),
  isSecret: ref(false),
  snippetId: 'snip',
  ...changes
})

const startsAsked = (): unknown[] =>
  main.asked.filter((asked) => asked[0] === 'start').map((asked) => asked[1])

describe('running a snippet tab', () => {
  it('asks main what is enabled when the tab opens, and offers nothing until it answers', async () => {
    const { view } = snippetRun(tab())
    expect(view.canRun()).toBe(false)
    expect(view.runnableLines()).toEqual([])
    await vi.waitFor(() => {
      expect(view.canRun()).toBe(true)
    })
    expect(view.runnableLines()).toEqual([2, 3, 4])
    expect(view.lineRangeFor(2)).toEqual({ firstLine: 1, lastLine: 3 })
  })

  // Its promise is that the contents land nowhere readable.
  it('offers no line of a secret snippet, or of a language that is off', async () => {
    await store.load()
    expect(snippetRun(tab({ isSecret: ref(true) })).view.runnableLines()).toEqual([])
    const php = snippetRun(tab({ language: ref('php'), content: ref('<?php\necho 1;') }))
    expect(php.view.canRun()).toBe(false)
    expect(php.view.runnableLines()).toEqual([])
  })

  it('knows whether there is anything to run', () => {
    expect(snippetRun(tab()).view.hasCode()).toBe(true)
    expect(snippetRun(tab({ content: ref('  \n ') })).view.hasCode()).toBe(false)
  })

  it('runs what is on screen, saved or not, under the id of the snippet', async () => {
    const { view } = snippetRun(tab({ snippetId: null }))
    view.start()
    await nextTick()
    expect(startsAsked()).toEqual([
      { key: 'tab', language: 'python', code: SCRIPT, snippetId: null }
    ])
    expect(view.isRunning()).toBe(true)
  })

  it('runs a pressed line with what leads up to it, and only its own curl command', async () => {
    const python = snippetRun(tab())
    python.view.startLine(2)
    python.view.startLine(1)
    await nextTick()
    expect(startsAsked()).toEqual([
      {
        key: 'tab',
        language: 'python',
        code: SCRIPT.split('\n').slice(0, 3).join('\n'),
        snippetId: 'snip'
      }
    ])
    expect(store.runFor('tab')).toMatchObject({ line: 2, firstLine: 1, lastLine: 3 })
    const curl = snippetRun(
      tab({ tabId: 'curls', language: ref('curl'), content: ref('curl https://a\ncurl https://b') })
    )
    curl.view.startLine(2)
    await nextTick()
    expect(startsAsked().at(-1)).toMatchObject({ key: 'curls', code: 'curl https://b' })
    expect(store.runFor('curls')).toMatchObject({ line: 2, firstLine: 2, lastLine: 2 })
  })

  it('runs again the way it ran last: the same line, or the whole snippet', async () => {
    const { view } = snippetRun(tab())
    view.startLine(2)
    await nextTick()
    view.runAgain()
    await nextTick()
    expect(startsAsked().at(-1)).toMatchObject({ code: SCRIPT.split('\n').slice(0, 3).join('\n') })
    view.start()
    await nextTick()
    view.runAgain()
    await nextTick()
    expect(startsAsked().at(-1)).toMatchObject({ code: SCRIPT })
  })

  it('stops its run, and closes it when the tab goes', async () => {
    const { view, unmount } = snippetRun(tab())
    view.start()
    await vi.waitFor(() => {
      expect(store.runFor('tab')).toMatchObject({ runId: 'r1' })
    })
    view.stop()
    expect(main.asked.at(-1)).toEqual(['stop', 'r1'])
    unmount()
    expect(store.runFor('tab')).toBeNull()
  })
})

interface Hovered {
  readonly move: (line: number | null) => void
  readonly leave: () => void
  readonly scroll: () => void
  readonly editor: unknown
  readonly disposals: string[]
}

function mouseOver(): Hovered {
  const listeners: Record<string, (event?: unknown) => void> = {}
  const disposals: string[] = []
  const listening =
    (name: string) =>
    (listener: (event?: unknown) => void): { dispose: () => void } => {
      listeners[name] = listener
      return { dispose: () => disposals.push(name) }
    }
  const editor = {
    onMouseMove: listening('move'),
    onMouseLeave: listening('leave'),
    onDidScrollChange: listening('scroll'),
    ['getDomNode']: (): object => ({
      ['getBoundingClientRect']: (): object => ({ top: 100, left: 300 })
    }),
    ['getLayoutInfo']: (): object => ({ lineNumbersLeft: 4, lineNumbersWidth: 20 }),
    ['getTopForLineNumber']: (line: number): number => (line - 1) * 19,
    ['getScrollTop']: (): number => 5,
    ['getOption']: (): number => 19
  }
  return {
    editor,
    disposals,
    move: (line) =>
      listeners['move']?.({ target: { position: line === null ? null : { lineNumber: line } } }),
    leave: () => listeners['leave']?.(),
    scroll: () => listeners['scroll']?.()
  }
}

async function gutterOver(
  mouse: Hovered,
  pressed: number[] = []
): Promise<ReturnType<typeof runGutter>> {
  vi.useFakeTimers()
  const ready = ref(false)
  const mountedGutter = runGutter({
    editor: () => mouse.editor,
    ready,
    runnableLines: ref(new Set([2, 3])),
    lineRangeFor: (line) => ({ firstLine: 1, lastLine: line + 1 }),
    startLine: (line) => pressed.push(line)
  })
  ready.value = true
  await nextTick()
  return mountedGutter
}

describe('the play button over a line number', () => {
  it('sits exactly on the number of a hovered line that can run, and nowhere else', async () => {
    const mouse = mouseOver()
    const { view } = await gutterOver(mouse)
    mouse.move(1)
    expect(view.spot.value).toBeNull()
    mouse.move(2)
    expect(view.spot.value).toEqual({
      line: 2,
      firstLine: 1,
      lastLine: 3,
      top: 100 + 19 - 5,
      left: 300 + 4,
      width: 20,
      height: 19
    })
    mouse.move(null)
    expect(view.spot.value).toBeNull()
  })

  it('stays while the pointer crosses from the line onto it, and goes when it leaves', async () => {
    const mouse = mouseOver()
    const { view } = await gutterOver(mouse)
    mouse.move(2)
    mouse.leave()
    view.enter()
    vi.advanceTimersByTime(500)
    mouse.move(1)
    expect(view.spot.value).not.toBeNull()
    view.leave()
    expect(view.spot.value).toBeNull()
  })

  it('goes a moment after the pointer leaves the editor, and at once when it scrolls', async () => {
    const mouse = mouseOver()
    const { view } = await gutterOver(mouse)
    mouse.move(2)
    mouse.leave()
    vi.advanceTimersByTime(119)
    expect(view.spot.value).not.toBeNull()
    vi.advanceTimersByTime(1)
    expect(view.spot.value).toBeNull()
    mouse.move(3)
    mouse.scroll()
    expect(view.spot.value).toBeNull()
  })

  it('runs the line it sits on, and nothing when it sits nowhere', async () => {
    const mouse = mouseOver()
    const pressed: number[] = []
    const { view } = await gutterOver(mouse, pressed)
    view.press()
    mouse.move(3)
    view.press()
    expect(pressed).toEqual([3])
  })

  it('lets go of the editor when the tab goes', async () => {
    const mouse = mouseOver()
    const { unmount } = await gutterOver(mouse)
    unmount()
    expect(mouse.disposals.toSorted()).toEqual(['leave', 'move', 'scroll'])
  })
})

describe('the settings row of a language', () => {
  const pythonStatus: LanguageStatus = {
    ...ENABLED,
    path: '/usr/bin/python3',
    stopAfterMinutes: 2,
    candidates: [
      { path: '/opt/python3', version: '3.12.1' },
      { path: '/usr/bin/python3', version: '1.2.3' }
    ]
  }

  it('shows the program in use, and follows main when it changes', async () => {
    const status = ref<LanguageStatus | null>(pythonStatus)
    const { view } = programField('python', status)
    expect(view.draft.value).toBe('/usr/bin/python3')
    expect(view.version()).toBe('1.2.3')
    expect(view.programs().map((found) => found.isCurrent)).toEqual([false, true])
    expect(view.hasMenu()).toBe(true)
    expect(view.canFindAgain()).toBe(true)
    status.value = { ...pythonStatus, path: '/opt/python3', version: '3.12.1' }
    expect(view.version()).toBeNull()
    await nextTick()
    expect(view.draft.value).toBe('/opt/python3')
    expect(view.version()).toBe('3.12.1')
  })

  it('sends a typed path to main, and nothing while it holds the program in use', () => {
    const { view } = programField('python', ref<LanguageStatus | null>(pythonStatus))
    view.submit()
    view.draft.value = '  '
    view.submit()
    expect(main.asked).toEqual([])
    view.draft.value = ' /typed/python3 '
    view.submit()
    expect(main.asked).toEqual([['usePath', 'python', '/typed/python3']])
  })

  it('picks a found program by its row, looks again and browses, all through main', () => {
    const { view } = programField('python', ref<LanguageStatus | null>(pythonStatus))
    view.choose(0)
    view.findAgain()
    view.browse()
    expect(main.asked).toEqual([
      ['choose', 'python', 0],
      ['findAgain', 'python'],
      ['browse', 'python']
    ])
  })

  it('is empty, with no menu, for a language that is off and never had a program', () => {
    const { view } = programField('php', ref<LanguageStatus | null>(OFF))
    expect(view.draft.value).toBe('')
    expect(view.hasMenu()).toBe(false)
    expect(view.canFindAgain()).toBe(false)
  })

  it('sends whole minutes to main, and puts back what main holds for anything else', () => {
    expect(committedMinutes('python', pythonStatus, '5')).toBe('5')
    expect(main.asked).toEqual([['setStopAfter', 'python', 5]])
    for (const typed of ['2', '', 'soon', '1441', '-3']) {
      expect(committedMinutes('python', pythonStatus, typed)).toBe('2')
    }
    expect(main.asked).toHaveLength(1)
  })
})
