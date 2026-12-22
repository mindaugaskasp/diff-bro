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

interface FakeEditor extends Record<string, unknown> {
  updateOptions: ReturnType<typeof vi.fn>
  addCommand: ReturnType<typeof vi.fn>
  release: ReturnType<typeof vi.fn>
}

function fakeEditor(): FakeEditor {
  const release = vi.fn()
  return {
    release,
    addAction: () => ({ dispose: release }),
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
    expect(input.isShowing('')).toBe(false)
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

describe('the find keybinding of an input', () => {
  it('is an action of its own editor, released when the editor goes', () => {
    const made = fakeEditor()
    Reflect.set(monaco.editor, 'create', () => made)
    const input = new MonacoInput({
      container: ref(document.createElement('div')),
      content: ref('secret'),
      language: ref('json')
    })
    input.create()
    expect([made.addCommand.mock.calls.length, made.release.mock.calls.length]).toEqual([0, 0])
    input.destroy()
    expect(made.release).toHaveBeenCalledOnce()
  })
})

describe('text the editor itself reported', () => {
  it('is not read out of the editor a second time', () => {
    const read = vi.fn(() => 'typed')
    const changed: ((change: { isFlush: boolean }) => void)[] = []
    const made = {
      ...fakeEditor(),
      ['getValue']: read,
      onDidChangeModelContent: (listener: (change: { isFlush: boolean }) => void): void => {
        changed.push(listener)
      }
    }
    Reflect.set(monaco.editor, 'create', () => made)
    const content = ref('')
    const input = new MonacoInput({
      container: ref(document.createElement('div')),
      content,
      language: ref('json')
    })
    input.create()
    expect([input.isShowing('typed'), input.isShowing('other')]).toEqual([true, false])
    read.mockClear()
    for (const listener of changed) listener({ isFlush: false })
    expect([content.value, input.isShowing('typed'), read.mock.calls.length]).toEqual([
      'typed',
      true,
      1
    ])
  })
})
