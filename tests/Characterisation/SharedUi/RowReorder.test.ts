// The reorder gesture, without a DOM. What makes this worth its own unit is
// the STATE between events: which group the drag started in, and whether the
// pointer is in the top or the bottom half of the row it is over.
import { type Mock, afterEach, describe, expect, it, vi } from 'vitest'
import { mountNested } from './harness'
import {
  type DragPress,
  REORDER_DRAG_TYPE,
  type RowDrag,
  type RowReorder,
  injectRowReorder,
  provideRowReorder,
  useRowReorder
} from './subject'

interface FakeDrag extends DragPress {
  ['dataTransfer']: {
    effectAllowed: string
    dropEffect: string
    ['setData']: Mock<(type: string, text: string) => void>
  }
  preventDefault: Mock<() => void>
}

const dragEvent = (over: Partial<Pick<DragPress, 'clientY' | 'currentTarget'>> = {}): FakeDrag => ({
  ['dataTransfer']: { effectAllowed: '', dropEffect: '', ['setData']: vi.fn() },
  preventDefault: vi.fn(),
  clientY: 0,
  currentTarget: { ['getBoundingClientRect']: () => ({ top: 0, height: 20 }) },
  ...over
})

const setup = (): { reorder: RowReorder; commit: Mock } => {
  const commit = vi.fn()
  const reorder = useRowReorder({ commit })
  return { reorder, commit }
}

describe('useRowReorder — where the drop lands', () => {
  it('drops ABOVE the row when the pointer is in its top half', () => {
    const { reorder, commit } = setup()
    reorder.onDragStart(dragEvent(), { group: 'snippets', index: 3 })
    reorder.onDragOver(dragEvent({ clientY: 4 }), { group: 'snippets', index: 0 })
    reorder.onDrop(dragEvent({ clientY: 4 }), { group: 'snippets', index: 0 })
    expect(commit).toHaveBeenCalledWith('snippets', 3, 0)
  })

  it('drops BELOW it when the pointer is in the bottom half', () => {
    const { reorder, commit } = setup()
    reorder.onDragStart(dragEvent(), { group: 'snippets', index: 3 })
    reorder.onDrop(dragEvent({ clientY: 16 }), { group: 'snippets', index: 0 })
    expect(commit).toHaveBeenCalledWith('snippets', 3, 1)
  })

  it('reads a row it cannot measure as its top half', () => {
    const { reorder, commit } = setup()
    reorder.onDragStart(dragEvent(), { group: 'snippets', index: 3 })
    reorder.onDrop(dragEvent({ clientY: 16, currentTarget: null }), {
      group: 'snippets',
      index: 0
    })
    expect(commit).toHaveBeenCalledWith('snippets', 3, 0)
  })
})

// The favourite boundary needs no guard of its own: each group is its own list,
// so confining a drag to the list it started in IS the rule.
describe('useRowReorder — a drag stays in its group', () => {
  it('refuses a drop in a different group', () => {
    const { reorder, commit } = setup()
    reorder.onDragStart(dragEvent(), { group: 'favorites', index: 0 })
    reorder.onDrop(dragEvent({ clientY: 4 }), { group: 'snippets', index: 2 })
    expect(commit).not.toHaveBeenCalled()
  })

  it('marks no row as a target while over a foreign group', () => {
    const { reorder } = setup()
    reorder.onDragStart(dragEvent(), { group: 'favorites', index: 0 })
    const over = dragEvent({ clientY: 4 })
    reorder.onDragOver(over, { group: 'snippets', index: 2 })
    expect(reorder.markerFor('snippets', 2)).toBe('')
    expect(over.preventDefault).not.toHaveBeenCalled()
  })

  it('ignores a drop that no drag of ours started', () => {
    const { reorder, commit } = setup()
    reorder.onDrop(dragEvent({ clientY: 4 }), { group: 'snippets', index: 0 })
    expect(commit).not.toHaveBeenCalled()
  })

  it('takes a drag over its own group as a move', () => {
    const { reorder } = setup()
    reorder.onDragStart(dragEvent(), { group: 'snippets', index: 0 })
    const over = dragEvent({ clientY: 4 })
    reorder.onDragOver(over, { group: 'snippets', index: 2 })
    expect(over.preventDefault).toHaveBeenCalled()
    expect(over.dataTransfer.dropEffect).toBe('move')
  })
})

describe('useRowReorder — dropping on itself', () => {
  it('does nothing when the row would not move', () => {
    const { reorder, commit } = setup()
    reorder.onDragStart(dragEvent(), { group: 'snippets', index: 2 })
    reorder.onDrop(dragEvent({ clientY: 4 }), { group: 'snippets', index: 2 })
    expect(commit).not.toHaveBeenCalled()
  })

  it('also does nothing dropping into the gap just below itself', () => {
    const { reorder, commit } = setup()
    reorder.onDragStart(dragEvent(), { group: 'snippets', index: 2 })
    reorder.onDrop(dragEvent({ clientY: 16 }), { group: 'snippets', index: 2 })
    expect(commit).not.toHaveBeenCalled()
  })
})

describe('useRowReorder — the indicator', () => {
  it('marks the row the pointer is over, above or below', () => {
    const { reorder } = setup()
    reorder.onDragStart(dragEvent(), { group: 'snippets', index: 0 })
    reorder.onDragOver(dragEvent({ clientY: 4 }), { group: 'snippets', index: 2 })
    expect(reorder.markerFor('snippets', 2)).toBe('above')
    reorder.onDragOver(dragEvent({ clientY: 16 }), { group: 'snippets', index: 2 })
    expect(reorder.markerFor('snippets', 2)).toBe('below')
  })

  it('marks nothing once the drag ends', () => {
    const { reorder } = setup()
    reorder.onDragStart(dragEvent(), { group: 'snippets', index: 0 })
    reorder.onDragOver(dragEvent({ clientY: 4 }), { group: 'snippets', index: 2 })
    reorder.onDragEnd()
    expect(reorder.markerFor('snippets', 2)).toBe('')
  })

  // A drop is an exit path too, and the one that used to leave a line behind.
  it('marks nothing after a drop', () => {
    const { reorder } = setup()
    reorder.onDragStart(dragEvent(), { group: 'snippets', index: 0 })
    reorder.onDragOver(dragEvent({ clientY: 4 }), { group: 'snippets', index: 2 })
    reorder.onDrop(dragEvent({ clientY: 4 }), { group: 'snippets', index: 2 })
    expect(reorder.markerFor('snippets', 2)).toBe('')
  })

  it('never marks the row being dragged', () => {
    const { reorder } = setup()
    reorder.onDragStart(dragEvent(), { group: 'snippets', index: 2 })
    reorder.onDragOver(dragEvent({ clientY: 4 }), { group: 'snippets', index: 2 })
    expect(reorder.markerFor('snippets', 2)).toBe('')
  })
})

describe('useRowReorder — the payload', () => {
  // The row is already an HTML5 drag source for "drop into the pane to
  // compare", so the reorder has to travel under its OWN type or a reorder
  // drag would open the row it was dragged past.
  it('sets its own drag type, not the compare one', () => {
    const { reorder } = setup()
    const started = dragEvent()
    reorder.onDragStart(started, { group: 'snippets', index: 0 })
    expect(started.dataTransfer.setData).toHaveBeenCalledWith(
      'application/x-diffbro-reorder',
      'snippets:0'
    )
    expect(REORDER_DRAG_TYPE).toBe('application/x-diffbro-reorder')
  })

  it('leaves what the drag allows to the row', () => {
    const { reorder } = setup()
    const started = dragEvent()
    reorder.onDragStart(started, { group: 'snippets', index: 0 })
    expect(started.dataTransfer.effectAllowed).toBe('')
  })

  it('reports a reorder in flight, so the compare drop can stand down', () => {
    const { reorder } = setup()
    expect(reorder.isReordering.value).toBe(false)
    reorder.onDragStart(dragEvent(), { group: 'snippets', index: 0 })
    expect(reorder.isReordering.value).toBe(true)
    reorder.onDragEnd()
    expect(reorder.isReordering.value).toBe(false)
  })
})

// While a row is being carried, the rest of the list dims so the one in flight
// reads against its next position rather than getting lost among its siblings.
describe('useRowReorder — the row in flight', () => {
  it('marks the source, and only the source', () => {
    const { reorder } = setup()
    reorder.onDragStart(dragEvent(), { group: 'snippets', index: 2 })
    expect(reorder.classFor('snippets', 2)).toContain('is-dragging')
    expect(reorder.classFor('snippets', 1)).not.toContain('is-dragging')
  })

  it('marks nothing in another group', () => {
    const { reorder } = setup()
    reorder.onDragStart(dragEvent(), { group: 'snippets', index: 2 })
    expect(reorder.classFor('favorites', 2)).not.toContain('is-dragging')
  })

  it('stops marking once the drag ends', () => {
    const { reorder } = setup()
    reorder.onDragStart(dragEvent(), { group: 'snippets', index: 2 })
    reorder.onDragEnd()
    expect(reorder.classFor('snippets', 2)).toBe('')
  })

  it('still marks the drop target while carrying', () => {
    const { reorder } = setup()
    reorder.onDragStart(dragEvent(), { group: 'snippets', index: 2 })
    reorder.onDragOver(dragEvent({ clientY: 4 }), { group: 'snippets', index: 0 })
    expect(reorder.classFor('snippets', 0)).toContain('drop-above')
    expect(reorder.classFor('snippets', 2)).toBe('is-dragging')
  })
})

describe('useRowReorder — one bundle per row', () => {
  it('wires the row to its own place in its group', () => {
    const { reorder, commit } = setup()
    reorder.onDragStart(dragEvent(), { group: 'snippets', index: 3 })
    const handlers = reorder.handlersFor('snippets', 0)
    handlers.dragover?.(dragEvent({ clientY: 16 }))
    expect(reorder.markerFor('snippets', 0)).toBe('below')
    handlers.drop?.(dragEvent({ clientY: 16 }))
    expect(commit).toHaveBeenCalledWith('snippets', 3, 1)
  })

  it('ends the drag from the row', () => {
    const { reorder } = setup()
    reorder.onDragStart(dragEvent(), { group: 'snippets', index: 3 })
    reorder.handlersFor('snippets', 3).dragend?.()
    expect(reorder.isReordering.value).toBe(false)
  })
})

describe('provideRowReorder and injectRowReorder', () => {
  const mounted = { unmount: (): void => undefined }
  afterEach(() => {
    mounted.unmount()
    document.body.innerHTML = ''
  })

  it('hands a row inside a list the list’s own reorder', () => {
    const seen: { provided?: RowReorder; injected?: RowDrag } = {}
    mounted.unmount = mountNested(
      () => {
        seen.provided = provideRowReorder(vi.fn())
      },
      () => {
        seen.injected = injectRowReorder()
      }
    )
    expect(seen.injected).toBe(seen.provided)
  })

  it('hands a row outside any list handlers that do nothing', () => {
    const seen: { injected?: RowDrag } = {}
    mounted.unmount = mountNested(
      () => undefined,
      () => {
        seen.injected = injectRowReorder()
      }
    )
    const inert = seen.injected
    expect(inert?.handlersFor('snippets', 0)).toEqual({})
    expect(inert?.classFor('snippets', 0)).toBe('')
    expect(inert?.markerFor('snippets', 0)).toBe('')
    expect(() => inert?.onDragStart(dragEvent(), { group: 'snippets', index: 0 })).not.toThrow()
  })

  it('commits a drop through what the list provided', () => {
    const commit = vi.fn()
    const seen: { injected?: RowDrag } = {}
    mounted.unmount = mountNested(
      () => {
        provideRowReorder(commit)
      },
      () => {
        seen.injected = injectRowReorder()
      }
    )
    seen.injected?.onDragStart(dragEvent(), { group: 'diffs', index: 0 })
    seen.injected?.handlersFor('diffs', 4).drop?.(dragEvent({ clientY: 4 }))
    expect(commit).toHaveBeenCalledWith('diffs', 0, 4)
  })
})
