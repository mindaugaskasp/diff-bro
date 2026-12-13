import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { routeDrop } from '../../../../src/App/RendererProcess/Drop/routeDrop'
import { useDiffStore } from '../../../../src/App/RendererProcess/Comparison/useDiffStore'
import { SNIPPET_DRAG_TYPE } from '../../../../src/Modules/Snippets/renderer'

// A transfer whose methods need their own object, as the browser's do.
class BoundTransfer {
  public readonly types = [SNIPPET_DRAG_TYPE]
  private readonly payload = JSON.stringify(['s1'])

  public ['getData'](flavour: string): string {
    return flavour === SNIPPET_DRAG_TYPE ? this.payload : ''
  }
}

const inDiffRegion = {
  closest: (selector: string): object | null => (selector.includes('drop-region') ? {} : null)
}

beforeEach(() => {
  setActivePinia(createPinia())
})

describe('a snippet dropped on the comparison from a real drag', () => {
  it('fills a side', async () => {
    const comparison = useDiffStore()
    const dropSnippets = vi.spyOn(comparison, 'dropSnippets').mockResolvedValue()
    await routeDrop(
      {
        dataTransfer: new BoundTransfer(),
        target: inDiffRegion,
        clientX: 0,
        preventDefault: vi.fn()
      },
      comparison
    )
    expect(dropSnippets).toHaveBeenCalledWith(['s1'], null)
  })
})
