import { describe, expect, it } from 'vitest'
import ComparisonStartSurface from '../../../../src/App/RendererProcess/Comparison/ComparisonStartSurface.vue'
import { useDiffStore } from '../../../../src/App/RendererProcess/Comparison/useDiffStore'
import { useSnippetStore } from '../../../../src/App/RendererProcess/Snippets/useSnippetStore'
import { mountComponent } from '../../../Shared/Ui/mountComponent'

const link = (mounted: ReturnType<typeof mountComponent>, place: number): HTMLElement =>
  mounted.findAll('.start-tiles .tile')[place] ?? document.createElement('button')

describe('ComparisonStartSurface', () => {
  it('starts a new, unsaved snippet', () => {
    const mounted = mountComponent(ComparisonStartSurface, {})
    link(mounted, 2).click()
    expect(useSnippetStore().editingSnippet).toEqual({ id: null })
  })

  it('opens the app’s comparison for pasted text', () => {
    const mounted = mountComponent(ComparisonStartSurface, {})
    link(mounted, 1).click()
    expect(useDiffStore().mode).toBe('paste')
  })

  it('offers the tour’s sample files beneath', () => {
    const mounted = mountComponent(ComparisonStartSurface, {})
    expect(mounted.findAll('.start-surface [data-tour="sample-chips"]')).toHaveLength(1)
  })
})
