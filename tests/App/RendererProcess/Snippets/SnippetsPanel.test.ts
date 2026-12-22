import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useDiffStore } from '../../../../src/App/RendererProcess/Comparison/useDiffStore'
import SnippetsPanel from '../../../../src/App/RendererProcess/Snippets/SnippetsPanel.vue'
import { useSnippetStore } from '../../../../src/App/RendererProcess/Snippets/useSnippetStore'
import { useUiStore } from '../../../../src/App/RendererProcess/Window/useUiStore'
import type { SnippetEntry } from '../../../../src/Modules/Snippets/Domain/Library/SnippetEntry'
import { NEW_ROW_TTL_MS } from '../../../../src/Shared/Ui/Row/newRowTtlMs'
import { mountComponent } from '../../../Shared/Ui/mountComponent'
import { libraryApi } from './libraryApi'
import { listedSnippet } from './listedEntries'

type Mounted = ReturnType<typeof mountComponent>

const LIBRARY: readonly SnippetEntry[] = [
  listedSnippet('a', { name: 'Alpha', order: 0 }),
  listedSnippet('b', { name: 'Bravo', order: 1 }),
  listedSnippet('c', { name: 'Charlie', order: 2 }),
  listedSnippet('w', { name: 'Work note', tags: ['work'], order: 3 }),
  listedSnippet('s', { name: 'Starred', favorite: true, order: 4 })
]

function panel(
  entries: readonly SnippetEntry[],
  props: Readonly<Record<string, unknown>> = {}
): Mounted {
  const pinia = createPinia()
  setActivePinia(pinia)
  useSnippetStore().entries = entries.map((entry) => ({ ...entry }))
  return mountComponent(SnippetsPanel, { ...props }, { api: libraryApi(), pinia })
}

const names = (mounted: Mounted): string[] => mounted.findAll('.nm').map((name) => name.textContent)
const rowOf = (mounted: Mounted, id: string): HTMLElement =>
  mounted.find(`li.row[data-snippet-id="${id}"]`)

function drag(target: HTMLElement, type: string): void {
  const moved = new Event(type, { bubbles: true, cancelable: true })
  Object.defineProperty(moved, 'dataTransfer', { value: { setData: vi.fn(), dropEffect: '' } })
  target.dispatchEvent(moved)
}

beforeEach(() => {
  localStorage.clear()
})

describe('SnippetsPanel listing', () => {
  it('invites a first snippet into an empty library', async () => {
    const mounted = panel([])
    expect(mounted.find('.empty-cta').textContent).toContain('New snippet')
    mounted.find('.empty-cta button').click()
    expect(useSnippetStore().editingSnippet).toEqual({ id: null })
    useSnippetStore().editingSnippet = null
    mounted.find('button[aria-label="New snippet"]').click()
    expect(useSnippetStore().editingSnippet).toEqual({ id: null })
    await mounted.settle()
  })

  it('lists favourites first, then the rest by tag', () => {
    const mounted = panel(LIBRARY)
    expect(names(mounted)).toEqual(['Starred', 'Work note', 'Alpha', 'Bravo', 'Charlie'])
    expect(rowOf(mounted, 's').classList.contains('favorite')).toBe(true)
    expect(mounted.findAll('.empty')).toEqual([])
  })

  it('narrows to what the search finds, and says when nothing matches', async () => {
    const mounted = panel(LIBRARY, { search: 'bra' })
    expect(names(mounted)).toEqual(['Bravo'])
    await mounted.setProps({ search: 'zzz' })
    await mounted.settle()
    expect(names(mounted)).toEqual([])
    expect(mounted.find('.no-matches').textContent).toContain('No matches')
    mounted.find('.no-matches button').click()
    expect(useUiStore().sidebarQuery).toBe('')
    await mounted.setProps({ search: 'zzz', tags: ['work'] })
    await mounted.settle()
    expect(mounted.find('.empty.small').textContent.trim()).toBe(
      'No snippets match — try removing a filter.'
    )
  })

  it('shows only the scoped tag', () => {
    const mounted = panel(LIBRARY, { tags: ['work'] })
    expect(names(mounted)).toEqual(['Work note'])
  })

  it('asks to manage a tag pressed with the context menu', () => {
    const mounted = panel(LIBRARY)
    mounted
      .find('[data-path="work"]')
      .dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }))
    expect(mounted.emissions('manageTag')).toEqual([
      [{ path: 'work', anchor: { left: 0, top: 0, bottom: 0 } }]
    ])
  })

  it('keeps clicks on its header actions from reaching the page', async () => {
    const mounted = panel(LIBRARY)
    const reached = vi.fn()
    mounted.root.addEventListener('click', reached)
    mounted.find('button[aria-label="Snippet library actions"]').click()
    mounted.find('button[aria-label="New snippet"]').click()
    await mounted.settle()
    expect(reached).not.toHaveBeenCalled()
    expect(mounted.findAll('.ctx')).toHaveLength(1)
  })
})

const altKey = (key: string): KeyboardEvent =>
  new KeyboardEvent('keydown', { key, altKey: true, bubbles: true, cancelable: true })

describe('SnippetsPanel reordering', () => {
  it('moves a row dropped below another and marks it moved', async () => {
    const mounted = panel(LIBRARY)
    drag(rowOf(mounted, 'a'), 'dragstart')
    await mounted.settle()
    expect(mounted.find('.tag-tree').classList.contains('reordering')).toBe(true)
    drag(rowOf(mounted, 'b'), 'dragover')
    drag(rowOf(mounted, 'b'), 'drop')
    await mounted.settle()
    expect(names(mounted)).toEqual(['Starred', 'Work note', 'Bravo', 'Alpha', 'Charlie'])
    expect(useUiStore().lastMovedRowId).toBe('a')
  })

  it('moves a row on the first drag in a library from before rows had an order', async () => {
    const unordered = ['a', 'b', 'c'].map((id, shown) =>
      listedSnippet(id, { name: id.toUpperCase(), createdAt: 100 - shown })
    )
    const mounted = panel(unordered)
    drag(rowOf(mounted, 'a'), 'dragstart')
    drag(rowOf(mounted, 'b'), 'dragover')
    drag(rowOf(mounted, 'b'), 'drop')
    await mounted.settle()
    expect(names(mounted)).toEqual(['B', 'A', 'C'])
  })

  it('moves a focused row a place down on Alt+Down, and back up on Alt+Up', async () => {
    const mounted = panel(LIBRARY)
    rowOf(mounted, 'a').querySelector('button')?.dispatchEvent(altKey('ArrowDown'))
    await mounted.settle()
    expect(names(mounted)).toEqual(['Starred', 'Work note', 'Bravo', 'Alpha', 'Charlie'])
    rowOf(mounted, 'a').dispatchEvent(altKey('ArrowUp'))
    await mounted.settle()
    expect(names(mounted)).toEqual(['Starred', 'Work note', 'Alpha', 'Bravo', 'Charlie'])
  })

  it('orders the library once per render, not once per row', () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    const store = useSnippetStore()
    store.entries = Array.from({ length: 50 }, (_unused, row) => listedSnippet(`r${String(row)}`))
    const ordered = vi.spyOn(store, 'others')
    mountComponent(SnippetsPanel, {}, { api: libraryApi(), pinia })
    expect(ordered.mock.calls.length).toBeLessThanOrEqual(2)
  })

  it('marks nothing moved when the dragged row left the library mid-drag', async () => {
    const mounted = panel([...LIBRARY.slice(0, 3), listedSnippet('d', { order: 3 })])
    drag(rowOf(mounted, 'd'), 'dragstart')
    useSnippetStore().entries = useSnippetStore().entries.filter((entry) => entry.id !== 'a')
    await mounted.settle()
    drag(rowOf(mounted, 'b'), 'dragover')
    drag(rowOf(mounted, 'b'), 'drop')
    await mounted.settle()
    expect(useUiStore().lastMovedRowId).toBeNull()
  })
})

describe('SnippetsPanel new rows', () => {
  const scrolled = vi.fn()

  beforeEach(() => {
    vi.useFakeTimers()
    Object.defineProperty(Element.prototype, 'scrollIntoView', {
      configurable: true,
      value: scrolled
    })
  })

  afterEach(() => {
    vi.useRealTimers()
    Reflect.deleteProperty(Element.prototype, 'scrollIntoView')
    scrolled.mockClear()
  })

  it('scrolls to the row just made, and retires its mark in time', async () => {
    const mounted = panel(LIBRARY)
    useUiStore().lastCreatedRowId = 'b'
    await mounted.settle()
    await mounted.settle()
    expect(scrolled).toHaveBeenCalledWith({ block: 'nearest' })
    vi.advanceTimersByTime(NEW_ROW_TTL_MS)
    expect(useUiStore().lastCreatedRowId).toBeNull()
  })

  it('says a new row is there when the filter hides it', async () => {
    const mounted = panel(LIBRARY, { search: 'alpha' })
    useUiStore().lastCreatedRowId = 'b'
    await mounted.settle()
    expect(useDiffStore().notice).toBe('"Bravo" was added, but the current filter hides it.')
    expect(scrolled).not.toHaveBeenCalled()
  })

  it('leaves a row it does not hold to the section that does', async () => {
    const mounted = panel(LIBRARY)
    useUiStore().lastCreatedRowId = 'not-a-snippet'
    await mounted.settle()
    expect(useDiffStore().notice).toBeNull()
    expect(scrolled).not.toHaveBeenCalled()
  })
})
