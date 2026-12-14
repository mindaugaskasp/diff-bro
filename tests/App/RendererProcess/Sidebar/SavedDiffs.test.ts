import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useSettingsStore } from '../../../../src/App/RendererProcess/Settings/useSettingsStore'
import SavedDiffs from '../../../../src/App/RendererProcess/Sidebar/SavedDiffs.vue'
import { useSnippetStore } from '../../../../src/App/RendererProcess/Snippets/useSnippetStore'
import { useVaultStore } from '../../../../src/App/RendererProcess/Vault/useVaultStore'
import { useUiStore } from '../../../../src/App/RendererProcess/Window/useUiStore'
import { ok } from '../../../../src/Shared/Kernel/ok'
import { mountComponent } from '../../../Shared/Ui/mountComponent'
import { libraryApi } from '../Snippets/libraryApi'
import { listedDiff, listedSnippet } from '../Snippets/listedEntries'

type Mounted = ReturnType<typeof mountComponent>
type Watching = (entries: readonly { readonly contentRect: { readonly width: number } }[]) => void

const watchers: { watch: Watching; watched: Element[]; isDisconnected: boolean }[] = []

class WidthWatcher {
  readonly #record: (typeof watchers)[number]

  public constructor(watch: Watching) {
    this.#record = { watch, watched: [], isDisconnected: false }
    watchers.push(this.#record)
  }

  public observe(target: Element): void {
    this.#record.watched.push(target)
  }

  public disconnect(): void {
    this.#record.isDisconnected = true
  }
}

const api = {
  ...libraryApi(),
  trustedKeys: vi.fn(async () => Promise.resolve(ok([]))),
  ownFingerprint: vi.fn(async () => Promise.resolve(ok<string | null>('AB12'))),
  ownKeyLabel: vi.fn(async () => Promise.resolve(ok('Me')))
}

function sidebar(panel: string): Mounted {
  const pinia = createPinia()
  setActivePinia(pinia)
  useSettingsStore().sidebarPanel = panel
  useSnippetStore().entries = [
    listedSnippet('s1', { name: 'Alpha', tags: ['work'] }),
    listedSnippet('s2', { name: 'Bravo' })
  ]
  useVaultStore().entries = [listedDiff('d1', { name: 'Release', tags: ['ops'] })]
  return mountComponent(SavedDiffs, {}, { api, pinia })
}

const snippetNames = (mounted: Mounted): string[] =>
  mounted.findAll('.snippets-section .nm').map((name) => name.textContent)

beforeEach(() => {
  localStorage.clear()
  vi.stubGlobal('ResizeObserver', WidthWatcher)
})

afterEach(() => {
  vi.unstubAllGlobals()
  watchers.splice(0)
  document.documentElement.style.removeProperty('--sidebar-w')
})

describe('SavedDiffs frame', () => {
  it('folds to its edge when collapsed', async () => {
    const mounted = sidebar('snippets')
    useSettingsStore().sidebarCollapsed = true
    await mounted.settle()
    const aside = mounted.find('aside.saved')
    expect(aside.classList.contains('collapsed')).toBe(true)
    expect(aside.style.width).toBe('')
    expect(mounted.findAll('.usb-panel')).toEqual([])
  })

  it('opens at its kept width and publishes the width it is drawn at', () => {
    const mounted = sidebar('snippets')
    const aside = mounted.find('aside.saved')
    expect(aside.style.width).toMatch(/^\d+px$/u)
    expect(watchers[0]?.watched).toContain(aside)
    watchers[0]?.watch([{ contentRect: { width: 264 } }])
    expect(document.documentElement.style.getPropertyValue('--sidebar-w')).toBe('264px')
    mounted.unmount()
    expect(watchers[0]?.isDisconnected).toBe(true)
  })

  it('keeps the countdowns live, purging what expired', async () => {
    vi.useFakeTimers()
    try {
      const mounted = sidebar('diffs')
      useVaultStore().entries = [
        listedDiff('soon', { name: 'Soon gone', expiresAt: Date.now() + 500 })
      ]
      await mounted.settle()
      expect(mounted.find('.diffs-panel').textContent).toContain('Soon gone')
      vi.advanceTimersByTime(1000)
      await mounted.settle()
      expect(useVaultStore().entries).toEqual([])
      mounted.unmount()
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('SavedDiffs panels', () => {
  it.each([
    ['home', '.home'],
    ['diffs', '.diffs-panel'],
    ['snippets', '.snippets-section'],
    ['keys', '.keys-panel']
  ])('shows the %s panel', async (panel, selector) => {
    const mounted = sidebar(panel)
    await mounted.settle()
    expect(mounted.find('.usb-panel').dataset['panel']).toBe(panel)
    expect(mounted.findAll(selector)).toHaveLength(1)
    expect(mounted.findAll('.usb-star')).toEqual([])
  })

  it('offers a search of every tool beside the tools, with no tag scope', async () => {
    const mounted = sidebar('tools')
    await mounted.settle()
    expect(mounted.findAll('.hash-btn')).toEqual([])
    mounted.find('.usb-star').click()
    expect(useUiStore().showCommandPalette).toBe(true)
    expect(useUiStore().paletteScope).toBe('tools')
  })
})

describe('SavedDiffs searching', () => {
  it('searches the open panel with what is typed', async () => {
    const mounted = sidebar('snippets')
    useUiStore().sidebarQuery = 'bra'
    await mounted.settle()
    expect(snippetNames(mounted)).toEqual(['Bravo'])
  })

  it('does not search for a # being typed', async () => {
    const mounted = sidebar('snippets')
    useUiStore().sidebarQuery = '#wo'
    await mounted.settle()
    expect(snippetNames(mounted)).toEqual(['Alpha', 'Bravo'])
  })

  it('scopes to a tag picked after #, and clears the scope', async () => {
    const mounted = sidebar('snippets')
    mounted.find('.hash-btn').click()
    await mounted.settle()
    mounted.find('.scope-list li').dispatchEvent(new MouseEvent('mousedown', { cancelable: true }))
    await mounted.settle()
    expect(useUiStore().sidebarTags).toEqual(['work'])
    expect(snippetNames(mounted)).toEqual(['Alpha'])
    expect(mounted.find('.scope-text').textContent).toBe('work')
    mounted.find('button[aria-label="Clear the work scope"]').click()
    await mounted.settle()
    expect(useUiStore().sidebarTags).toEqual([])
  })
})

describe('SavedDiffs managing tags', () => {
  it.each([
    ['snippets', 'work'],
    ['diffs', 'ops']
  ])('manages a tag pressed in the %s panel until closed', async (panel, tag) => {
    const mounted = sidebar(panel)
    await mounted.settle()
    mounted
      .find(`[data-path="${tag}"]`)
      .dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }))
    await mounted.settle()
    expect(mounted.findAll('.manage')).toHaveLength(1)
    mounted.find('.manage-backdrop').click()
    await mounted.settle()
    expect(mounted.findAll('.manage')).toEqual([])
  })
})
