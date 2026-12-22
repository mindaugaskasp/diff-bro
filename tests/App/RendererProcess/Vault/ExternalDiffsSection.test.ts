import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import { useDiffStore } from '../../../../src/App/RendererProcess/Comparison/useDiffStore'
import ExternalDiffsSection from '../../../../src/App/RendererProcess/Vault/ExternalDiffsSection.vue'
import { useVaultStore } from '../../../../src/App/RendererProcess/Vault/useVaultStore'
import { useUiStore } from '../../../../src/App/RendererProcess/Window/useUiStore'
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

type Shown = Mounted<PropsOf<typeof ExternalDiffsSection>>

const RECEIVED = ['first', 'second', 'third'].map((name, order) =>
  savedDiffOf(name, { from: 'Ana', order })
)

let scrolled: string[] = []

beforeEach(() => {
  localStorage.clear()
  scrolled = scrollingRows()
})

afterEach(() => {
  stopScrollingRows()
  vi.useRealTimers()
})

function mountSection(
  entries: SavedDiff[],
  props: { search?: string; tags?: string[] } = {},
  options: MountOptions = {}
): Shown {
  return mountComponent(ExternalDiffsSection, props, {
    api: sectionBridge().api,
    pinia: piniaHolding(entries),
    ...options
  })
}

const namesIn = (mounted: Shown): string[] =>
  mounted.findAll('li.diff .name').map((name) => name.textContent)

async function markNewRow(mounted: Shown, id: string): Promise<void> {
  useUiStore().lastCreatedRowId = id
  await mounted.settle()
}

describe('ExternalDiffsSection', () => {
  it('says it is empty until someone sends a diff', () => {
    const mounted = mountSection([savedDiffOf('mine')])
    expect(mounted.find('.section-body .empty-note').textContent.trim()).toBe('Empty')
    expect(mounted.find('.section-title').textContent).toBe('External diffs')
    expect(mounted.find('.count-chip').textContent).toBe('0')
  })

  it('offers the import while nothing has been received', async () => {
    const bridge = sectionBridge()
    const mounted = mountSection([], {}, { api: bridge.api })
    const offer = mounted.find('.empty-cta button', HTMLButtonElement)
    expect(offer.textContent.trim()).toBe('Import shared diff…')
    offer.click()
    await mounted.settle()
    expect(bridge.imports).toEqual([0])
  })

  it('lists the diffs others sent', () => {
    expect(namesIn(mountSection(RECEIVED))).toEqual(['first', 'second', 'third'])
  })

  it('says so when the search hides every one, with the way back', () => {
    useUiStore().sidebarQuery = 'nothing like it'
    const mounted = mountSection(RECEIVED, { search: 'nothing like it' })
    expect(mounted.find('.rows .no-matches').textContent).toContain('No matches')
    mounted.find('.rows .no-matches button').click()
    expect(useUiStore().sidebarQuery).toBe('')
  })

  it('asks to remove a tag filter that hides every one', () => {
    const mounted = mountSection(RECEIVED, { tags: ['work'] })
    expect(mounted.find('.rows .empty').textContent.trim()).toBe(
      'No shared diffs match — try removing a filter.'
    )
  })

  it('imports a shared diff from the plus button', () => {
    const bridge = sectionBridge()
    const mounted = mountSection([], {}, { api: bridge.api })
    mounted.find('[aria-label="Import a shared diff"]').click()
    expect(bridge.imports).toHaveLength(1)
  })

  it('puts the switch the panel hands it in place of its title', () => {
    const mounted = mountSection([], {}, { slots: { title: () => h('b', 'Mine | Received') } })
    expect(mounted.find('.section-head b').textContent).toBe('Mine | Received')
    expect(mounted.findAll('.section-title')).toEqual([])
  })
})

describe('ExternalDiffsSection, a diff just received', () => {
  it('scrolls to it, and retires the mark after a while', async () => {
    vi.useFakeTimers()
    const mounted = mountSection(RECEIVED)
    await markNewRow(mounted, 'second')
    expect(scrolled).toEqual(['second'])
    vi.advanceTimersByTime(NEW_ROW_TTL_MS)
    expect(useUiStore().lastCreatedRowId).toBeNull()
  })

  it('says the search hides it', async () => {
    const mounted = mountSection(RECEIVED, { search: 'third' })
    await markNewRow(mounted, 'first')
    expect(useDiffStore().notice).toBe('"first" was added, but the current filter hides it.')
  })

  it('leaves a diff of your own to the other section', async () => {
    const mounted = mountSection([...RECEIVED, savedDiffOf('mine')], { search: 'third' })
    await markNewRow(mounted, 'mine')
    expect([scrolled, useDiffStore().notice]).toEqual([[], null])
  })
})

describe('ExternalDiffsSection, a row dragged onto another', () => {
  it('moves it there and marks it moved', async () => {
    const mounted = mountSection(RECEIVED)
    const rows = (): HTMLElement[] => mounted.findAll('li.diff')
    rows()[0]?.dispatchEvent(dragEventOf('dragstart'))
    rows()[2]?.dispatchEvent(dragEventOf('drop'))
    await mounted.settle()
    expect(namesIn(mounted)).toEqual(['second', 'third', 'first'])
    expect(useUiStore().lastMovedRowId).toBe('first')
  })

  it('moves nothing once the diff it carried has gone', async () => {
    const mounted = mountSection(RECEIVED)
    mounted.findAll('li.diff')[2]?.dispatchEvent(dragEventOf('dragstart'))
    useVaultStore().entries.splice(1, 1)
    await mounted.settle()
    mounted.findAll('li.diff')[0]?.dispatchEvent(dragEventOf('drop'))
    await mounted.settle()
    expect(useUiStore().lastMovedRowId).toBeNull()
  })
})
