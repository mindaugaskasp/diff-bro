import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { type Ref, nextTick, ref } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { type MonacoInput, type Selection, useMonacoInput } from './subject'
import { FIND_KEYS, type FakeCodeEditor, monaco, resetMonaco } from './fakeMonaco'
import { mountFor } from '../SharedUi/harness'
import { useSettingsStore } from '../../../src/App/RendererProcess/Settings/useSettingsStore'
import { useUiStore } from '../../../src/App/RendererProcess/Window/useUiStore'

interface InputCase {
  input: MonacoInput
  content: Ref<string>
  language: Ref<string>
  container: Ref<HTMLElement | null>
  readOnly: Ref<boolean>
}

interface InputOpening {
  content?: string
  language?: string
  ['readOnly']?: boolean
  isHidden?: boolean
  options?: Readonly<Record<string, unknown>>
}

const unmounts: (() => void)[] = []

function containerOf(isHidden: boolean): HTMLElement | null {
  if (isHidden) return null
  const element = document.createElement('div')
  document.body.append(element)
  return element
}

function mountInput(opening: InputOpening = {}): InputCase {
  const refs = {
    content: ref(opening.content ?? ''),
    language: ref(opening.language ?? 'python'),
    container: ref(containerOf(opening.isHidden === true)),
    readOnly: ref(opening.readOnly === true)
  }
  const { answer, unmount } = mountFor(() =>
    useMonacoInput({ ...refs, ...(opening.options ? { options: opening.options } : {}) })
  )
  unmounts.push(unmount)
  return { input: answer, ...refs }
}

function lastEditor(): FakeCodeEditor {
  const editor = monaco.editors.at(-1)
  if (!editor) throw new Error('no editor was created')
  return editor
}

const upperCased = (selection: Selection): Selection => ({
  text:
    selection.text.slice(0, selection.start) +
    selection.text.slice(selection.start, selection.end).toUpperCase() +
    selection.text.slice(selection.end),
  start: selection.start,
  end: selection.end
})

beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
  resetMonaco()
})

afterEach(() => {
  for (const unmount of unmounts.splice(0)) unmount()
  document.body.replaceChildren()
})

const TWO_SPACED = 'if a:\n  b = 1\n  c = 2\nif d:'

describe('useMonacoInput indentation', () => {
  it('takes the indent of code pasted after its language was picked', () => {
    mountInput()
    const editor = lastEditor()
    expect(editor.model.getOptions().tabSize).toBe(4)
    editor.paste(TWO_SPACED)
    expect(editor.model.getOptions()).toEqual({ insertSpaces: true, tabSize: 2 })
  })

  it('takes the indent of content that arrives after the editor opened', async () => {
    const { content } = mountInput()
    content.value = TWO_SPACED
    await nextTick()
    expect(lastEditor().model.getOptions().tabSize).toBe(2)
  })

  it('keeps the language indent while code is typed', () => {
    mountInput()
    const editor = lastEditor()
    editor.typeText('if a:\n  b')
    expect(editor.model.getOptions().tabSize).toBe(4)
  })

  it('detects again when the language changes', async () => {
    const { language } = mountInput({ language: 'plaintext' })
    language.value = 'yaml'
    await nextTick()
    expect(lastEditor().model.language).toBe('yaml')
    expect(lastEditor().model.getOptions().tabSize).toBe(2)
  })

  it('opens Go with tabs, the language’s own indent', () => {
    mountInput({ language: 'go' })
    expect(lastEditor().model.getOptions()).toEqual({ insertSpaces: false, tabSize: 4 })
  })
})

describe('useMonacoInput: the editor it opens', () => {
  it('opens on the content and language, under the app’s own theme, quiet', () => {
    const { input } = mountInput({ content: 'print(1)' })
    const editor = lastEditor()
    expect(editor.options).toMatchObject({
      value: 'print(1)',
      language: 'python',
      readOnly: false,
      theme: 'diffbro',
      editContext: false,
      automaticLayout: true,
      minimap: { enabled: false },
      overviewRulerLanes: 0,
      overviewRulerBorder: false,
      hideCursorInOverviewRuler: true,
      scrollbar: { useShadows: false },
      scrollBeyondLastLine: false,
      contextmenu: false,
      cursorWidth: 1
    })
    expect(input.ready.value).toBe(true)
    expect(input.editorInstance()).toBe(editor)
  })

  it('defines its theme before the editor that names it', () => {
    mountInput()
    expect(monaco.definedThemes.map((defined) => defined.name)).toEqual(['diffbro'])
    expect(monaco.shownThemes).toEqual(['diffbro'])
  })

  it('takes the options it is given over its own', () => {
    mountInput({ options: { lineNumbers: 'off', minimap: { enabled: true } } })
    expect(lastEditor().options).toMatchObject({ lineNumbers: 'off', minimap: { enabled: true } })
  })

  it('sets the code text at its own size, by the shared zoom', () => {
    useUiStore().zoomDiff(1)
    mountInput()
    expect(lastEditor().updates[0]).toEqual({ fontSize: 12.5 * useUiStore().diffZoom })
  })

  it('opens read-only when asked, and follows the switch', async () => {
    const { readOnly } = mountInput({ readOnly: true })
    expect(lastEditor().options['readOnly']).toBe(true)
    readOnly.value = false
    await nextTick()
    expect(lastEditor().updates.at(-1)).toEqual({ readOnly: false })
  })

  it('re-tints the editor when the theme changes', async () => {
    mountInput()
    useSettingsStore().setTheme('dark')
    await nextTick()
    expect(monaco.definedThemes.at(-1)?.theme).toMatchObject({ base: 'vs-dark' })
  })

  it('closes the editor when the component goes', () => {
    const { input } = mountInput()
    const editor = lastEditor()
    unmounts.splice(0).at(0)?.()
    expect(editor.isDisposed).toBe(true)
    expect(input.ready.value).toBe(false)
  })
})

describe('useMonacoInput: the container comes and goes', () => {
  it('opens nothing until there is a container', () => {
    const { input } = mountInput({ isHidden: true })
    expect(monaco.editors).toHaveLength(0)
    expect(input.ready.value).toBe(false)
    expect(input.editorInstance()).toBeNull()
  })

  it('opens when the container appears, and closes when it goes', async () => {
    const { input, container } = mountInput({ isHidden: true, content: 'kept' })
    container.value = containerOf(false)
    await nextTick()
    const editor = lastEditor()
    expect(editor.options['value']).toBe('kept')
    expect(input.ready.value).toBe(true)
    container.value = null
    await nextTick()
    expect(editor.isDisposed).toBe(true)
    expect(input.ready.value).toBe(false)
    expect(input.editorInstance()).toBeNull()
  })

  it('opens a new editor on what was typed when the container comes back', async () => {
    const { container, content } = mountInput({ content: 'first' })
    lastEditor().typeText(' and more')
    container.value = null
    await nextTick()
    container.value = containerOf(false)
    await nextTick()
    expect(monaco.editors).toHaveLength(2)
    expect(lastEditor().options['value']).toBe('first and more')
    expect(content.value).toBe('first and more')
  })

  it('does nothing without an editor: no find, layout or edit', () => {
    const { input } = mountInput({ isHidden: true })
    const transform = vi.fn(upperCased)
    input.openFind(true)
    input.layout()
    input.applySelectionEdit(transform)
    input.reset('fresh')
    expect(transform).not.toHaveBeenCalled()
  })
})

describe('useMonacoInput: the text, both ways', () => {
  it('carries what is typed into the content', () => {
    const { content } = mountInput()
    lastEditor().typeText('typed')
    expect(content.value).toBe('typed')
  })

  it('replaces existing text as one undoable edit', async () => {
    const { content } = mountInput({ content: 'old' })
    const editor = lastEditor()
    content.value = 'new'
    await nextTick()
    expect(editor.edits).toEqual([{ source: 'replace', text: 'new' }])
    expect(editor.counts.undoStops).toBe(2)
    expect(editor.counts.setValue).toBe(0)
    expect(editor.model.text).toBe('new')
  })

  it('sets the text outright when the edit is refused', async () => {
    const { content } = mountInput({ content: 'old' })
    const editor = lastEditor()
    editor.isRefusingEdits = true
    content.value = 'new'
    await nextTick()
    expect(editor.counts.undoStops).toBe(1)
    expect(editor.counts.setValue).toBe(1)
    expect(editor.model.text).toBe('new')
  })

  it('sets the text of an empty editor outright', async () => {
    const { content } = mountInput()
    const editor = lastEditor()
    content.value = 'first text'
    await nextTick()
    expect(editor.counts.setValue).toBe(1)
    expect(editor.counts.undoStops).toBe(0)
    expect(editor.edits).toEqual([])
  })

  it('leaves the editor alone when the content already matches it', async () => {
    const { content } = mountInput()
    const editor = lastEditor()
    editor.typeText('same')
    content.value = 'same'
    await nextTick()
    expect(editor.counts.setValue).toBe(0)
    expect(editor.edits).toEqual([])
  })

  it('resets to a new text and puts the caret back', () => {
    const { input, content } = mountInput({ content: 'old' })
    const editor = lastEditor()
    input.reset('new')
    expect(content.value).toBe('new')
    expect(editor.model.text).toBe('new')
    expect(editor.counts.focus).toBe(1)
    input.reset()
    expect(content.value).toBe('')
  })

  it('reports where the caret is, once it moves', () => {
    const { input } = mountInput()
    expect(input.cursor.value).toBeNull()
    lastEditor().moveCaret({ lineNumber: 3, column: 7 })
    expect(input.cursor.value).toEqual({ line: 3, column: 7 })
  })

  it('lays the editor out again when asked', () => {
    const { input } = mountInput()
    input.layout()
    expect(lastEditor().counts.layout).toBe(1)
  })
})

describe('useMonacoInput: an edit of the selection', () => {
  it('hands the transform the text and the selection as offsets', () => {
    const { input } = mountInput({ content: 'one\ntwo three' })
    lastEditor().select(4, 7)
    const transform = vi.fn(upperCased)
    input.applySelectionEdit(transform)
    expect(transform).toHaveBeenCalledWith({ text: 'one\ntwo three', start: 4, end: 7 })
  })

  it('writes the answer as one undo step, selects it again and takes the focus', () => {
    const { input, content } = mountInput({ content: 'one\ntwo three' })
    const editor = lastEditor()
    editor.select(4, 7)
    input.applySelectionEdit(upperCased)
    expect(editor.edits).toEqual([{ source: 'toolbar', text: 'one\nTWO three' }])
    expect(editor.counts.undoStops).toBe(2)
    expect(editor.selected).toEqual({
      start: { lineNumber: 2, column: 1 },
      end: { lineNumber: 2, column: 4 }
    })
    expect(editor.counts.focus).toBe(1)
    expect(content.value).toBe('one\nTWO three')
  })

  it('changes nothing when the transform declines', () => {
    const { input } = mountInput({ content: 'text' })
    const editor = lastEditor()
    input.applySelectionEdit(() => null)
    expect(editor.edits).toEqual([])
    expect(editor.counts.undoStops).toBe(0)
    expect(editor.selected).toBeNull()
  })
})

describe('useMonacoInput: find', () => {
  it('opens find, or find and replace, and takes the focus', () => {
    const { input } = mountInput()
    const editor = lastEditor()
    input.openFind(false)
    input.openFind(true)
    expect(editor.actionsRun).toEqual(['actions.find', 'editor.action.startFindReplaceAction'])
    expect(editor.counts.focus).toBe(2)
  })

  it('never offers replace on a read-only editor', () => {
    const { input } = mountInput({ readOnly: true })
    input.openFind(true)
    expect(lastEditor().actionsRun).toEqual(['actions.find'])
  })

  it('binds Ctrl/Cmd+F to find and replace while editable, to find while read-only', async () => {
    const { readOnly } = mountInput()
    const editor = lastEditor()
    expect(editor.bindings.map((binding) => binding.keys)).toEqual([FIND_KEYS])
    editor.bindings[0]?.run()
    readOnly.value = true
    await nextTick()
    editor.bindings[0]?.run()
    expect(editor.actionsRun).toEqual(['editor.action.startFindReplaceAction', 'actions.find'])
  })
})
