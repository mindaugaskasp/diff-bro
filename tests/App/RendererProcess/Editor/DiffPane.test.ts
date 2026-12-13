import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { ref } from 'vue'
import { DiffPane } from '../../../../src/App/RendererProcess/Editor/DiffPane'

beforeEach(() => {
  setActivePinia(createPinia())
})

describe('a diff pane with no container', () => {
  it('makes no editor, feeds nothing, and lets go of nothing', () => {
    const pane = new DiffPane({ container: ref(null), original: ref('a'), modified: ref('b') })
    pane.create()
    pane.setModels()
    pane.destroy()
    expect(pane.stats.value).toBeNull()
  })
})
