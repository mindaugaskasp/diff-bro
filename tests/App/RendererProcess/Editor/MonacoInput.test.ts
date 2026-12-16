import * as monaco from 'monaco-editor'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick, ref } from 'vue'
import { MonacoInput } from '../../../../src/App/RendererProcess/Editor/MonacoInput'
import { useUiStore } from '../../../../src/App/RendererProcess/Window/useUiStore'

const realCreate = monaco.editor.create

beforeEach(() => {
  setActivePinia(createPinia())
})
afterEach(() => {
  Reflect.set(monaco.editor, 'create', realCreate)
})

const subscription = (): { dispose: () => void } => ({ dispose: vi.fn() })

function fakeEditor(): { updateOptions: ReturnType<typeof vi.fn> } & Record<string, unknown> {
  return {
    updateOptions: vi.fn(),
    ['getModel']: (): null => null,
    onDidChangeCursorPosition: subscription,
    onDidChangeModelContent: subscription,
    onDidPaste: subscription,
    addCommand: vi.fn(),
    dispose: vi.fn()
  }
}

describe('an input with no container', () => {
  it('has no editor, finds nothing, and reads its switch', () => {
    const readOnly = ref(true)
    const input = new MonacoInput({
      container: ref(null),
      content: ref(''),
      language: ref('json'),
      readOnly
    })
    input.create()
    input.openFind(true)
    expect([input.current(), input.ready.value, input.isReadOnly()]).toEqual([null, false, true])
    readOnly.value = false
    expect(input.isReadOnly()).toBe(false)
  })
})

describe('an input whose editor was destroyed', () => {
  it('no longer follows the code zoom', async () => {
    const made = fakeEditor()
    Reflect.set(monaco.editor, 'create', () => made)
    const input = new MonacoInput({
      container: ref(document.createElement('div')),
      content: ref(''),
      language: ref('json')
    })
    input.create()
    input.destroy()
    made.updateOptions.mockClear()
    useUiStore().diffZoom = 2
    await nextTick()
    expect(made.updateOptions).not.toHaveBeenCalled()
  })
})
