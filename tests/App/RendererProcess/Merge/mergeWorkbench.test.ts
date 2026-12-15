import { createPinia, setActivePinia } from 'pinia'
import { nextTick } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useSettingsStore } from '../../../../src/App/RendererProcess/Settings/useSettingsStore'
import { useUiStore } from '../../../../src/App/RendererProcess/Window/useUiStore'

interface Made {
  readonly calls: (readonly unknown[])[]
  readonly fontSizes: unknown[]
  editor: object
}

const made = vi.hoisted((): Made => ({ calls: [], fontSizes: [], editor: {} }))
const FIXED = 1
const FULL_LANE = 7

vi.mock('monaco-editor', () => ({
  editor: {
    TrackedRangeStickiness: { NeverGrowsWhenTypingAtEdges: FIXED },
    OverviewRulerLane: { Full: FULL_LANE },
    create: (host: unknown, options: unknown): object => {
      made.calls.push(['create', host, options])
      return made.editor
    },
    defineTheme: (): void => undefined,
    setTheme: (name: unknown): void => {
      made.calls.push(['setTheme', name])
    }
  }
}))

const { mergeWorkbench } = await import('../../../../src/App/RendererProcess/Merge/mergeWorkbench')

const RANGE = { startLineNumber: 1, startColumn: 1, endLineNumber: 2, endColumn: 4 }
const ignore = (): void => undefined

const recording =
  (name: string, answer?: unknown) =>
  (...given: unknown[]): unknown => {
    made.calls.push([name, ...given])
    return answer
  }

function fakeModel(): object {
  return {
    ['getEOL']: () => '\r\n',
    ['getLineCount']: () => 3,
    ['getLineMaxColumn']: (line: number) => line + 10,
    ['getValueInRange']: () => 'picked',
    ['getDecorationRange']: () => RANGE,
    deltaDecorations: recording('deltaDecorations', ['decoration-1'])
  }
}

function fakeEditor(model: object | null): object {
  return {
    ['getModel']: () => model,
    updateOptions: ({ fontSize }: { fontSize?: number }): void => {
      if (fontSize !== undefined) made.fontSizes.push(fontSize)
    },
    ['getValue']: () => 'text',
    setValue: recording('setValue'),
    executeEdits: recording('executeEdits'),
    onDidScrollChange: recording('onDidScrollChange'),
    onDidChangeModelContent: recording('onDidChangeModelContent'),
    ['getTopForLineNumber']: (line: number) => line * 20,
    ['getLayoutInfo']: () => ({ height: 300 }),
    ['getScrollTop']: () => 40,
    setScrollTop: recording('setScrollTop'),
    revealLineInCenter: recording('revealLineInCenter'),
    setPosition: recording('setPosition'),
    focus: recording('focus'),
    dispose: recording('dispose')
  }
}

beforeEach(() => {
  setActivePinia(createPinia())
  made.calls.length = 0
  made.fontSizes.length = 0
})

describe('mergeWorkbench.createEditor', () => {
  it('makes a pane with the merge options, read-only where asked', () => {
    made.editor = fakeEditor(fakeModel())
    const host = document.createElement('div')
    mergeWorkbench.createEditor(host, 'ours', true)
    expect(made.calls[0]).toEqual([
      'create',
      host,
      expect.objectContaining({ value: 'ours', readOnly: true, theme: 'diffbro' })
    ])
  })

  it('reads the text and its model through the editor', () => {
    made.editor = fakeEditor(fakeModel())
    const pane = mergeWorkbench.createEditor(document.createElement('div'), '', false)
    const read = [pane.text(), pane.eol(), pane.lineCount(), pane.lineEnd(2)]
    expect([...read, pane.textIn(RANGE), pane.rangeOf('decoration-1')]).toEqual([
      'text',
      '\r\n',
      3,
      12,
      'picked',
      RANGE
    ])
  })

  it('answers neutral values while the editor holds no model', () => {
    made.editor = fakeEditor(null)
    const pane = mergeWorkbench.createEditor(document.createElement('div'), '', false)
    const read = [pane.eol(), pane.lineCount(), pane.lineEnd(1), pane.textIn(RANGE)]
    expect([...read, pane.rangeOf('gone'), pane.decorate([], [])]).toEqual([
      '\n',
      0,
      1,
      '',
      null,
      []
    ])
  })

  it('draws decorations in the editor own words', () => {
    made.editor = fakeEditor(fakeModel())
    const pane = mergeWorkbench.createEditor(document.createElement('div'), '', false)
    const drawn = {
      className: 'ours',
      isWholeLine: true,
      edgeClassName: 'edge',
      rulerColor: '#123456',
      isFixedAtEdges: true
    }
    const ids = pane.decorate(
      ['old'],
      [
        { range: RANGE, options: drawn },
        { range: RANGE, options: { className: 'plain' } }
      ]
    )
    expect(ids).toEqual(['decoration-1'])
    expect(made.calls.at(-1)).toEqual([
      'deltaDecorations',
      ['old'],
      [
        {
          range: RANGE,
          options: {
            className: 'ours',
            isWholeLine: true,
            linesDecorationsClassName: 'edge',
            overviewRuler: { color: '#123456', position: FULL_LANE },
            stickiness: FIXED
          }
        },
        { range: RANGE, options: { className: 'plain' } }
      ]
    ])
  })
})

describe('mergeWorkbench panes', () => {
  it('edits, scrolls, reveals and lets go through the editor', () => {
    made.editor = fakeEditor(fakeModel())
    const pane = mergeWorkbench.createEditor(document.createElement('div'), '', false)
    pane.setText('new')
    pane.replace(RANGE, 'theirs')
    pane.onScroll(ignore)
    pane.onChange(ignore)
    pane.scrollTo(80)
    pane.reveal(5)
    pane.dispose()
    expect(made.calls.slice(1).map((call) => call[0])).toEqual([
      'setValue',
      'executeEdits',
      'onDidScrollChange',
      'onDidChangeModelContent',
      'setScrollTop',
      'revealLineInCenter',
      'setPosition',
      'focus',
      'dispose'
    ])
    expect([pane.topOf(3), pane.height(), pane.scrollTop()]).toEqual([60, 300, 40])
  })
})

describe('mergeWorkbench text size', () => {
  it('draws the panes at the zoom of document content until the pane is let go', async () => {
    made.editor = fakeEditor(fakeModel())
    const pane = mergeWorkbench.createEditor(document.createElement('div'), '', false)
    useUiStore().diffZoom = 2
    await nextTick()
    pane.dispose()
    useUiStore().diffZoom = 3
    await nextTick()
    expect(made.fontSizes).toEqual([12.5, 25])
  })
})

describe('mergeWorkbench theme', () => {
  it('reads the app theme, and nothing when the setting is not a name', () => {
    const settings = useSettingsStore()
    Reflect.set(settings, 'theme', 'nord')
    expect(mergeWorkbench.theme()).toBe('nord')
    Reflect.set(settings, 'theme', null)
    expect(mergeWorkbench.theme()).toBe('')
  })

  it('tints the editors with the app palette', () => {
    mergeWorkbench.applyTheme()
    expect(made.calls).toContainEqual(['setTheme', 'diffbro'])
  })
})
