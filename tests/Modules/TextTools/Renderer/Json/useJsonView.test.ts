import { describe, expect, it } from 'vitest'
import { ref } from 'vue'
import { useJsonView } from '../../../../../src/Modules/TextTools/Renderer/Json/useJsonView'

describe('useJsonView', () => {
  it('offers Text first and opens on it', () => {
    const { view, views, isTreeShown } = useJsonView(() => true)
    expect(views.value).toEqual([
      { id: 'text', label: 'Text' },
      { id: 'tree', label: 'Tree' }
    ])
    expect(view.value).toBe('text')
    expect(isTreeShown.value).toBe(false)
  })

  it('shows the tree once it is picked and there is one', () => {
    const hasTree = ref(false)
    const { view, isTreeShown } = useJsonView(() => hasTree.value)
    view.value = 'tree'
    expect(isTreeShown.value).toBe(false)
    hasTree.value = true
    expect(isTreeShown.value).toBe(true)
    view.value = 'text'
    expect(isTreeShown.value).toBe(false)
  })
})
