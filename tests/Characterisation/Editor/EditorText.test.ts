import { beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { type EditorOptions, type FontSource, useEditorText } from './subject'
import { monaco, resetMonaco } from './fakeMonaco'
import { useEditorFontStore } from '../../../src/App/RendererProcess/Settings/useEditorFontStore'
import { useUiStore } from '../../../src/App/RendererProcess/Window/useUiStore'

interface RecordingEditor extends FontSource {
  readonly updateOptions: ReturnType<typeof vi.fn<(options: EditorOptions) => void>>
}

const fakeEditor = (fontSize: number): RecordingEditor => ({
  ['getOption']: () => ({ fontSize }),
  updateOptions: vi.fn<(options: EditorOptions) => void>()
})

const lastOptions = (editor: RecordingEditor): EditorOptions =>
  editor.updateOptions.mock.calls.at(-1)?.[0] ?? {}

const zoomIn = (): void => {
  useUiStore().zoomDiff(1)
}

beforeEach(() => {
  localStorage.clear()
  Reflect.set(window, 'api', {})
  setActivePinia(createPinia())
  resetMonaco()
})

describe('useEditorText: size', () => {
  it('starts an editor at the zoom already in force', () => {
    zoomIn()
    const editor = fakeEditor(12)
    useEditorText().attach(editor)
    expect(lastOptions(editor).fontSize).toBe(13)
  })

  it('follows the shared level from the platform size it read', async () => {
    const editor = fakeEditor(14)
    useEditorText().attach(editor)
    zoomIn()
    await nextTick()
    expect(lastOptions(editor).fontSize).toBe(15)
  })

  it('reads the size from the side that shows it, for a diff editor', () => {
    const diff = { updateOptions: vi.fn<(options: EditorOptions) => void>() }
    useEditorText().attach(diff, fakeEditor(12))
    expect(diff.updateOptions.mock.calls.at(-1)?.[0].fontSize).toBe(12)
  })

  it('scales a fixed base without rounding it away', () => {
    const editor = fakeEditor(99)
    useEditorText({ basePx: 12.5 }).attach(editor)
    expect(lastOptions(editor).fontSize).toBe(12.5)
  })

  it('scales a fixed base by the zoom, unrounded', async () => {
    const editor = fakeEditor(99)
    useEditorText({ basePx: 12.5 }).attach(editor)
    zoomIn()
    await nextTick()
    expect(lastOptions(editor).fontSize).toBe(12.5 * useUiStore().diffZoom)
  })

  it('stops touching an editor once detached', async () => {
    const editor = fakeEditor(12)
    const text = useEditorText()
    text.attach(editor)
    text.detach()
    zoomIn()
    await nextTick()
    expect(editor.updateOptions).toHaveBeenCalledTimes(1)
  })
})

describe('useEditorText: face', () => {
  it('leaves Monaco its own face by default', () => {
    const editor = fakeEditor(12)
    useEditorText().attach(editor)
    expect(lastOptions(editor)).not.toHaveProperty('fontFamily')
  })

  it('applies the chosen face, and follows a change', async () => {
    useEditorFontStore().setFamily('Menlo')
    const editor = fakeEditor(12)
    useEditorText().attach(editor)
    expect(lastOptions(editor).fontFamily).toBe('"Menlo", monospace')
    useEditorFontStore().setFamily('Courier New')
    await nextTick()
    expect(lastOptions(editor).fontFamily).toBe('"Courier New", monospace')
  })

  it('goes back to the default face when the choice is cleared', async () => {
    useEditorFontStore().setFamily('Menlo')
    const editor = fakeEditor(12)
    useEditorText().attach(editor)
    useEditorFontStore().setFamily('')
    await nextTick()
    expect(lastOptions(editor).fontFamily).toBe('DEFAULT_FACE')
  })

  it('has Monaco measure the text again after the face changes', async () => {
    useEditorText().attach(fakeEditor(12))
    useEditorFontStore().setFamily('Menlo')
    await nextTick()
    expect(monaco.remeasures).toBe(1)
  })

  it('neither sets a face nor measures with no editor attached', async () => {
    const editor = fakeEditor(12)
    const text = useEditorText()
    text.attach(editor)
    text.detach()
    useEditorFontStore().setFamily('Menlo')
    await nextTick()
    expect(editor.updateOptions).toHaveBeenCalledOnce()
    expect(monaco.remeasures).toBe(0)
  })
})
