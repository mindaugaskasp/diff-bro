import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { useSettingsStore } from '../../../../src/App/RendererProcess/Settings/useSettingsStore'
import { useTabsStore } from '../../../../src/App/RendererProcess/Tabs/useTabsStore'
import { cameraScroller } from '../../../../src/Modules/ImageExport/renderer'

interface Made {
  readonly calls: (readonly unknown[])[]
  readonly names: string[]
  editor: object
}

const made = vi.hoisted((): Made => ({ calls: [], names: [], editor: {} }))

vi.mock('monaco-editor', () => ({
  Uri: { from: (parts: { path: string }): string => `diff:${parts.path}` },
  editor: {
    EditorOption: { fontInfo: 'fontInfo' },
    EditorOptions: { fontFamily: { defaultValue: 'mono' } },
    remeasureFonts: (): void => undefined,
    createModel: (text: string, language: string, name: string): object => {
      made.names.push(name)
      return {
        text,
        dispose: (): void => {
          made.calls.push(['disposeModel', text, language])
        }
      }
    },
    createDiffEditor: (host: unknown, options: unknown): object => {
      made.calls.push(['createDiffEditor', host, options])
      return made.editor
    },
    defineTheme: (): void => undefined,
    setTheme: (name: unknown): void => {
      made.calls.push(['setTheme', name])
    }
  }
}))

const { diffWorkbench } =
  await import('../../../../src/App/RendererProcess/Comparison/diffWorkbench')

const VIEW = { isSideBySide: true, shouldIgnoreTrimWhitespace: false }
const LEFT = { text: 'left', language: 'plaintext' }
const RIGHT = { text: 'right', language: 'plaintext' }

const recording =
  (name: string) =>
  (...given: unknown[]): void => {
    made.calls.push([name, ...given])
  }

function codeEditor(side: string): object {
  return {
    ['getOption']: () => ({ fontSize: 13 }),
    updateOptions: recording(`${side}.updateOptions`),
    setScrollTop: recording(`${side}.setScrollTop`),
    onDidChangeCursorSelection: recording(`${side}.onDidChangeCursorSelection`),
    onDidChangeCursorPosition: recording(`${side}.onDidChangeCursorPosition`),
    onDidChangeModel: recording(`${side}.onDidChangeModel`),
    setPosition: recording(`${side}.setPosition`),
    revealLineInCenter: recording(`${side}.revealLineInCenter`)
  }
}

function fakeDiffEditor(changes: unknown): { editor: object; compare: () => void } {
  const heard: (() => void)[] = []
  const modified = codeEditor('modified')
  const original = codeEditor('original')
  const editor = {
    ['getModifiedEditor']: (): object => modified,
    ['getOriginalEditor']: (): object => original,
    setModel: recording('setModel'),
    updateOptions: recording('updateOptions'),
    onDidUpdateDiff: (listener: () => void): void => {
      heard.push(listener)
    },
    ['getLineChanges']: (): unknown => changes,
    layout: recording('layout'),
    dispose: recording('dispose')
  }
  const compare = (): void => {
    for (const listener of heard) listener()
  }
  return { editor, compare }
}

const namesOf = (): unknown[] => made.calls.map((call) => call[0])

beforeEach(() => {
  setActivePinia(createPinia())
  made.calls.length = 0
  made.names.length = 0
  cameraScroller.register(null)
})

describe('diffWorkbench.open', () => {
  it('makes the editor in the app theme, and the picture follows its panes', () => {
    made.editor = fakeDiffEditor([]).editor
    const host = document.createElement('div')
    diffWorkbench().open(host, VIEW)
    expect(made.calls).toContainEqual(['setTheme', 'diffbro'])
    expect(made.calls).toContainEqual([
      'createDiffEditor',
      host,
      expect.objectContaining({ theme: 'diffbro', renderSideBySide: true })
    ])
    expect(cameraScroller.current()).not.toBeNull()
  })

  it('names each text it shows, and never two alike', () => {
    made.editor = fakeDiffEditor([]).editor
    const diff = diffWorkbench().open(document.createElement('div'), VIEW)
    diff.show(LEFT, RIGHT)
    diff.show(RIGHT, LEFT)
    const { names } = made
    expect(names).toHaveLength(4)
    expect(new Set(names).size).toBe(4)
    expect(names.every((name) => name.startsWith('diff:/'))).toBe(true)
  })

  it('shows new texts, letting go of the old ones only after', () => {
    made.editor = fakeDiffEditor([]).editor
    const diff = diffWorkbench().open(document.createElement('div'), VIEW)
    diff.show(LEFT, RIGHT)
    made.calls.length = 0
    diff.show(RIGHT, LEFT)
    expect(namesOf()).toEqual(['setModel', 'disposeModel', 'disposeModel'])
  })

  it('keeps the texts it shows, handing on the last comparison again', () => {
    const fake = fakeDiffEditor([{ modifiedStartLineNumber: 3 }])
    made.editor = fake.editor
    const diff = diffWorkbench().open(document.createElement('div'), VIEW)
    const heard: unknown[] = []
    diff.show(LEFT, RIGHT)
    diff.show({ ...LEFT }, { ...RIGHT })
    diff.onDiff((changes) => heard.push(changes))
    made.calls.length = 0
    diff.show({ ...LEFT }, { ...RIGHT })
    expect(namesOf()).not.toContain('setModel')
    expect(heard).toEqual([[{ modifiedStartLineNumber: 3 }]])
    diff.show(LEFT, { text: 'right', language: 'yaml' })
    expect(namesOf()).toContain('setModel')
  })

  it('lets go of the picture while hidden, and lays itself out when shown again', () => {
    made.editor = fakeDiffEditor([]).editor
    const diff = diffWorkbench().open(document.createElement('div'), VIEW)
    const scroller = cameraScroller.current()
    made.calls.length = 0
    diff.setShown(false)
    expect([cameraScroller.current(), namesOf()]).toEqual([null, []])
    diff.setShown(true)
    expect(cameraScroller.current()).toBe(scroller)
    expect(namesOf().at(-1)).toBe('layout')
  })

  it('changes the view in place', () => {
    made.editor = fakeDiffEditor([]).editor
    const diff = diffWorkbench().open(document.createElement('div'), VIEW)
    diff.setView({ isSideBySide: false, shouldIgnoreTrimWhitespace: true })
    expect(made.calls.at(-1)).toEqual([
      'updateOptions',
      { renderSideBySide: false, ignoreTrimWhitespace: true }
    ])
  })

  it('lets go of the editor, then its texts, and of the picture', () => {
    made.editor = fakeDiffEditor([]).editor
    const diff = diffWorkbench().open(document.createElement('div'), VIEW)
    diff.show(LEFT, RIGHT)
    made.calls.length = 0
    diff.dispose()
    expect(namesOf()).toEqual(['dispose', 'disposeModel', 'disposeModel'])
    expect(cameraScroller.current()).toBeNull()
  })
})

describe('diffWorkbench comparing', () => {
  it('hands on each comparison and puts the tab back where it was scrolled', () => {
    const tabs = useTabsStore()
    tabs.init()
    Object.assign(tabs.activeTab ?? {}, { scrollTop: 120 })
    const fake = fakeDiffEditor([{ modifiedStartLineNumber: 1 }])
    made.editor = fake.editor
    const heard: unknown[] = []
    diffWorkbench()
      .open(document.createElement('div'), VIEW)
      .onDiff((changes) => heard.push(changes))
    fake.compare()
    expect(heard).toEqual([[{ modifiedStartLineNumber: 1 }]])
    expect(made.calls).toContainEqual(['modified.setScrollTop', 120])
  })

  it('restores nothing before the first comparison has come back', () => {
    const fake = fakeDiffEditor(null)
    made.editor = fake.editor
    diffWorkbench()
      .open(document.createElement('div'), VIEW)
      .onDiff(() => undefined)
    fake.compare()
    expect(namesOf()).not.toContain('modified.setScrollTop')
  })
})

type Telling = (told?: unknown) => void

function listenerOf(name: string): Telling {
  const listener = made.calls.find((call) => call[0] === name)?.[1]
  if (typeof listener !== 'function') throw new Error(`nothing listens to ${name}`)
  return (told) => {
    Reflect.apply(listener, undefined, [told])
  }
}

describe('diffWorkbench stepping through changes', () => {
  it('says the line the cursor stands on in the changed text, and the first for new texts', () => {
    made.editor = fakeDiffEditor([]).editor
    const lines: number[] = []
    diffWorkbench()
      .open(document.createElement('div'), VIEW)
      .onCursor((line) => lines.push(line))
    listenerOf('modified.onDidChangeCursorPosition')({ position: { lineNumber: 7 } })
    listenerOf('modified.onDidChangeModel')()
    expect(lines).toEqual([7, 1])
  })

  it('puts the cursor on a line of the changed text and brings it into view', () => {
    made.editor = fakeDiffEditor([]).editor
    const diff = diffWorkbench().open(document.createElement('div'), VIEW)
    made.calls.length = 0
    diff.goToLine(12)
    expect(made.calls).toEqual([
      ['modified.setPosition', { lineNumber: 12, column: 1 }],
      ['modified.revealLineInCenter', 12]
    ])
  })
})

const themeCount = (): number => made.calls.filter(([name]) => name === 'setTheme').length

describe('diffWorkbench theme', () => {
  it('defines the editor theme once for many editors, and once per change of the app theme', async () => {
    const settings = useSettingsStore()
    for (let opened = 0; opened < 3; opened += 1) {
      made.editor = fakeDiffEditor(null).editor
      diffWorkbench().open(document.createElement('div'), VIEW)
    }
    expect(themeCount()).toBe(1)
    settings.theme = 'nord'
    await nextTick()
    expect(themeCount()).toBe(2)
  })
})
