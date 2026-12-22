import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { type VNode, h } from 'vue'
import { useDiffStore } from '../../../../src/App/RendererProcess/Comparison/useDiffStore'
import { useTabsStore } from '../../../../src/App/RendererProcess/Tabs/useTabsStore'
import SavedDiffsSection from '../../../../src/App/RendererProcess/Vault/SavedDiffsSection.vue'
import { useVaultStore } from '../../../../src/App/RendererProcess/Vault/useVaultStore'
import { useUiStore } from '../../../../src/App/RendererProcess/Window/useUiStore'
import { MAX_TABS } from '../../../../src/Modules/Tabs/Domain/Capacity/maxTabs'
import type { SavedDiff } from '../../../../src/Modules/Vault/Domain/SavedDiff'
import { NEW_ROW_TTL_MS } from '../../../../src/Shared/Ui/Row/newRowTtlMs'
import {
  type Mounted,
  type MountOptions,
  type PropsOf,
  mountComponent
} from '../../../Shared/Ui/mountComponent'
import { savedDiffOf } from './savedDiffOf'
import {
  dragEventOf,
  piniaHolding,
  scrollingRows,
  sectionBridge,
  stopScrollingRows
} from './sectionHarness'

type Shown = Mounted<PropsOf<typeof SavedDiffsSection>>

const OWN = ['first', 'second', 'third'].map((name, order) => savedDiffOf(name, { order }))

let scrolled: string[] = []

beforeEach(() => {
  localStorage.clear()
  scrolled = scrollingRows()
})

afterEach(() => {
  stopScrollingRows()
  vi.useRealTimers()
})

interface Filter {
  readonly search?: string
  readonly tags?: readonly string[]
}

function mountSection(entries: SavedDiff[], props: Filter = {}, options: MountOptions = {}): Shown {
  const pinia = piniaHolding(entries)
  useTabsStore().init()
  return mountComponent(SavedDiffsSection, props, {
    api: sectionBridge().api,
    pinia,
    ...options
  })
}

const namesIn = (mounted: Shown): string[] =>
  mounted.findAll('li.diff .name').map((name) => name.textContent)

const addButton = (mounted: Shown): HTMLButtonElement =>
  mounted.find('[aria-label="New comparison from pasted text"]', HTMLButtonElement)

async function markNewRow(mounted: Shown, id: string): Promise<void> {
  useUiStore().lastCreatedRowId = id
  await mounted.settle()
}

describe('SavedDiffsSection', () => {
  it('offers a new comparison while nothing of yours is saved', () => {
    const mounted = mountSection([savedDiffOf('sent', { from: 'Ana' })])
    expect(mounted.find('.section-body > .empty-note').textContent.trim()).toBe('Empty')
    mounted.find('.empty-cta button').click()
    expect(useDiffStore().mode).toBe('paste')
  })

  it('opens a new comparison from the plus button', () => {
    const mounted = mountSection(OWN)
    expect(addButton(mounted).dataset['tip']).toBe('New comparison, ready for pasted text')
    addButton(mounted).click()
    expect(useDiffStore().mode).toBe('paste')
  })

  it('refuses a new comparison while the tabs are full', async () => {
    const mounted = mountSection([])
    for (let opened = 1; opened < MAX_TABS; opened += 1) useTabsStore().newUntitledTab()
    await mounted.settle()
    expect(addButton(mounted).disabled).toBe(true)
    expect(addButton(mounted).dataset['tip']).toMatch(/ — close one first$/u)
    expect(mounted.find('.empty-cta button', HTMLButtonElement).disabled).toBe(true)
  })

  it('lists your diffs, starred first, under their count', () => {
    const mounted = mountSection([...OWN, savedDiffOf('starred', { favorite: true })])
    expect(namesIn(mounted)).toEqual(['starred', 'first', 'second', 'third'])
    expect(mounted.find('.count-chip').textContent).toBe('4')
  })

  it('says so when the search hides every one, with the way back', () => {
    useUiStore().sidebarQuery = 'nothing like it'
    const mounted = mountSection(OWN, { search: 'nothing like it' })
    expect(mounted.find('.no-matches').textContent).toContain('No matches')
    mounted.find('.no-matches button').click()
    expect(useUiStore().sidebarQuery).toBe('')
  })

  it('asks to remove a tag filter that hides every one', () => {
    const mounted = mountSection(OWN, { tags: ['work'] })
    expect(mounted.find('p.empty.small').textContent.trim()).toBe(
      'No saved diffs match — try removing a filter.'
    )
  })

  it('shows the branch of the tag it is scoped to', () => {
    const tagged = [savedDiffOf('work one', { tags: ['work'] }), savedDiffOf('home one')]
    const mounted = mountSection(tagged, { tags: ['work'] })
    expect(namesIn(mounted)).toEqual(['work one'])
  })

  it('asks to manage a tag from its branch', () => {
    const mounted = mountSection([savedDiffOf('work one', { tags: ['work'] })])
    mounted.find('.ts-head[data-path="work"]').dispatchEvent(new MouseEvent('contextmenu'))
    expect(mounted.emissions('manageTag')).toEqual([
      [{ path: 'work', anchor: { left: 0, top: 0, bottom: 0 } }]
    ])
  })

  it('puts the switch the panel hands it in place of its title, and leads with its own', () => {
    const slots = {
      title: (): VNode => h('b', 'Mine | Received'),
      lead: (): VNode => h('i', 'proposals')
    }
    const mounted = mountSection([], {}, { slots })
    expect(mounted.find('.section-head b').textContent).toBe('Mine | Received')
    expect(mounted.find('.section-body i').textContent).toBe('proposals')
  })
})

describe('SavedDiffsSection, a diff just saved', () => {
  it('scrolls to it, and retires the mark after a while', async () => {
    vi.useFakeTimers()
    const mounted = mountSection(OWN)
    await markNewRow(mounted, 'second')
    expect(scrolled).toEqual(['second'])
    vi.advanceTimersByTime(NEW_ROW_TTL_MS)
    expect(useUiStore().lastCreatedRowId).toBeNull()
  })

  it('says the search hides it', async () => {
    const mounted = mountSection(OWN, { search: 'third' })
    await markNewRow(mounted, 'first')
    expect(useDiffStore().notice).toBe('"first" was added, but the current filter hides it.')
  })

  it('leaves a received diff to the other section', async () => {
    const mounted = mountSection([...OWN, savedDiffOf('sent', { from: 'Ana' })], {
      search: 'third'
    })
    await markNewRow(mounted, 'sent')
    expect([scrolled, useDiffStore().notice]).toEqual([[], null])
  })
})

describe('SavedDiffsSection, a row dragged onto another', () => {
  it('moves it there and marks it moved', async () => {
    const mounted = mountSection(OWN)
    const rows = (): HTMLElement[] => mounted.findAll('li.diff')
    rows()[0]?.dispatchEvent(dragEventOf('dragstart'))
    await mounted.settle()
    expect(mounted.find('.tag-tree').classList.contains('reordering')).toBe(true)
    rows()[2]?.dispatchEvent(dragEventOf('drop'))
    await mounted.settle()
    expect(namesIn(mounted)).toEqual(['second', 'third', 'first'])
    expect(useUiStore().lastMovedRowId).toBe('first')
  })

  it('moves a starred one among the starred', async () => {
    const starred = ['one', 'two'].map((name, order) =>
      savedDiffOf(name, { order, favorite: true })
    )
    const mounted = mountSection(starred)
    mounted.findAll('li.diff')[0]?.dispatchEvent(dragEventOf('dragstart'))
    mounted.findAll('li.diff')[1]?.dispatchEvent(dragEventOf('dragover'))
    await mounted.settle()
    expect(mounted.findAll('li.diff')[1]?.classList.contains('drop-below')).toBe(true)
    mounted.findAll('li.diff')[1]?.dispatchEvent(dragEventOf('drop'))
    await mounted.settle()
    expect(
      useVaultStore()
        .favoritesOwn()
        .map((entry) => entry.name)
    ).toEqual(['two', 'one'])
  })

  it('moves nothing once the diff it carried has gone', async () => {
    const mounted = mountSection(OWN)
    mounted.findAll('li.diff')[2]?.dispatchEvent(dragEventOf('dragstart'))
    useVaultStore().entries.splice(1, 1)
    await mounted.settle()
    mounted.findAll('li.diff')[0]?.dispatchEvent(dragEventOf('drop'))
    await mounted.settle()
    expect(useUiStore().lastMovedRowId).toBeNull()
  })
})
