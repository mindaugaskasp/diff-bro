import * as monaco from 'monaco-editor'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick, ref } from 'vue'
import { DiffPane } from '../../../../src/App/RendererProcess/Editor/DiffPane'
import { useUiStore } from '../../../../src/App/RendererProcess/Window/useUiStore'

const real = { ...monaco.editor }

beforeEach(() => {
  setActivePinia(createPinia())
})
afterEach(() => {
  Object.assign(monaco.editor, real)
})

const subscription = (): { dispose: () => void } => ({ dispose: vi.fn() })

describe('a diff pane with no container', () => {
  it('makes no editor, feeds nothing, and lets go of nothing', () => {
    const pane = new DiffPane({ container: ref(null), original: ref('a'), modified: ref('b') })
    pane.create()
    pane.setModels()
    pane.destroy()
    expect(pane.stats.value).toBeNull()
  })
})

describe('a diff pane whose editor was destroyed', () => {
  it('no longer follows the code zoom', async () => {
    const made = {
      updateOptions: vi.fn(),
      ['getModifiedEditor']: (): object => ({ ['getOption']: () => ({ fontSize: 13 }) }),
      onDidUpdateDiff: subscription,
      setModel: vi.fn(),
      dispose: vi.fn()
    }
    Object.assign(monaco.editor, {
      createDiffEditor: () => made,
      createModel: () => ({ dispose: vi.fn() })
    })
    const pane = new DiffPane({
      container: ref(document.createElement('div')),
      original: ref('a'),
      modified: ref('b')
    })
    pane.create()
    pane.destroy()
    made.updateOptions.mockClear()
    useUiStore().diffZoom = 2
    await nextTick()
    expect(made.updateOptions).not.toHaveBeenCalled()
  })
})
