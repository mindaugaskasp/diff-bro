import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { useDiffStore } from '../../../../src/App/RendererProcess/Comparison/useDiffStore'
import HomePanel from '../../../../src/App/RendererProcess/Home/HomePanel.vue'
import { useSettingsStore } from '../../../../src/App/RendererProcess/Settings/useSettingsStore'
import { useToolsStore } from '../../../../src/App/RendererProcess/TextTools/useToolsStore'
import { useVaultStore } from '../../../../src/App/RendererProcess/Vault/useVaultStore'
import { useUiStore } from '../../../../src/App/RendererProcess/Window/useUiStore'
import type { SavedDiff } from '../../../../src/Modules/Vault/Domain/SavedDiff'
import { type Mounted, type PropsOf, mountComponent } from '../../../Shared/Ui/mountComponent'
import { savedDiffOf } from '../Vault/savedDiffOf'

type Shown = Mounted<PropsOf<typeof HomePanel>>

const EXPIRED_NOTICE = 'This saved diff has expired or could not be decrypted.'

const locked = {
  openText: (): Promise<{ ok: false; error: 'vault-key-unavailable' }> =>
    Promise.resolve({ ok: false, error: 'vault-key-unavailable' })
}

beforeEach(() => {
  localStorage.clear()
})

function mountHome(entries: SavedDiff[], search?: string): Shown {
  const pinia = createPinia()
  setActivePinia(pinia)
  useVaultStore().entries = entries
  const props = search === undefined ? {} : { search }
  return mountComponent(HomePanel, props, { api: locked, pinia })
}

const headsIn = (mounted: Shown): string[] =>
  mounted.findAll('.home-head').map((head) => head.textContent)

const namesIn = (mounted: Shown, selector: string): string[] =>
  mounted.findAll(`${selector} .row-2-name`).map((name) => name.textContent)

const namesOf = (block: HTMLElement | undefined, selector: string): string[] =>
  [...(block?.querySelectorAll(`${selector} .row-2-name`) ?? [])].map((name) => name.textContent)

describe('HomePanel, an empty library', () => {
  it('says it is empty, and offers no tools', () => {
    const mounted = mountHome([])
    expect(headsIn(mounted)).toEqual([])
    expect(mounted.findAll('.tile')).toEqual([])
    const note = mounted.find('.empty-note')
    expect(note.textContent.trim()).toBe('Empty')
    expect(note.querySelector('svg.app-icon')).not.toBeNull()
    expect(mounted.findAll('.no-matches')).toEqual([])
  })

  it('offers a new comparison, which opens in paste mode', () => {
    const mounted = mountHome([])
    const offer = mounted.find('.empty-cta button', HTMLButtonElement)
    expect(offer.textContent.trim()).toBe('New comparison')
    offer.click()
    expect(useDiffStore().mode).toBe('paste')
  })

  it('says a search matched nothing as every panel does, and clears it', () => {
    const mounted = mountHome([savedDiffOf('Release')], 'nothing like it')
    useUiStore().sidebarQuery = 'nothing like it'
    expect(headsIn(mounted)).toEqual([])
    expect(mounted.find('.no-matches').textContent).toContain('No matches')
    expect(mounted.findAll('.empty-note')).toEqual([])
    mounted.find('.no-matches button').click()
    expect(useUiStore().sidebarQuery).toBe('')
  })
})

describe('HomePanel, the library', () => {
  it('pins starred diffs as rows, once, under the tiles of the pinned tools', async () => {
    const mounted = mountHome([
      savedDiffOf('Starred', { favorite: true, tags: ['work'], format: 'json' }),
      savedDiffOf('From Ana', { favorite: true, from: 'Ana' }),
      savedDiffOf('Loose')
    ])
    useToolsStore().togglePin('json')
    await mounted.settle()
    expect(headsIn(mounted)).toEqual(['Pinned', 'Recent'])
    const [pins, recent] = mounted.findAll('.home-block')
    expect(namesOf(pins, '.home-row')).toEqual(['Starred', 'From Ana'])
    expect(namesOf(pins, '.home-grid .tile')).toEqual(['JSON'])
    expect(mounted.find('.home-head + *').className).toBe('home-grid')
    expect(namesOf(recent, '.home-row')).toEqual(['Loose'])
    expect(pins?.querySelector('.home-row .row-kind')?.textContent).toBe('Diff · JSON')
    expect(pins?.querySelector('.home-row .home-age')?.textContent).toBe('now')
    expect(mounted.findAll('.home-pin .home-delete')).toEqual([])
    expect(mounted.find('.home-pin .tile').dataset['tip']).toBe('JSON')
  })

  it('draws no Recent, and no day, when everything recent is pinned', () => {
    const mounted = mountHome([savedDiffOf('Starred', { favorite: true })])
    expect(headsIn(mounted)).toEqual(['Pinned'])
    expect(mounted.findAll('.home-day')).toEqual([])
    expect(mounted.findAll('.home-grid')).toEqual([])
  })

  it('opens a pinned tool', async () => {
    const mounted = mountHome([])
    useToolsStore().togglePin('json')
    await mounted.settle()
    expect(mounted.findAll('.empty-note')).toEqual([])
    expect(mounted.findAll('.home-row')).toEqual([])
    mounted.find('.home-pin .tile').click()
    expect(useUiStore().textTool).toBe('json')
  })

  it('lists what is recent by day, each with its kind, format, tags and age', () => {
    const mounted = mountHome([savedDiffOf('Release', { tags: ['work'], format: 'json' })])
    expect(headsIn(mounted)).toEqual(['Recent'])
    expect(mounted.find('.home-day').textContent).toBe('Today')
    const meta = mounted.find('.home-row .row-2-meta')
    expect(meta.querySelector('.row-kind')?.textContent).toBe('Diff · JSON')
    expect([...meta.querySelectorAll('.tag-word .tw-label')].map((tag) => tag.textContent)).toEqual(
      ['work']
    )
    expect(mounted.find('.home-row .home-line .home-age').textContent).toBe('now')
    expect(mounted.findAll('.home-item .home-delete')).toHaveLength(1)
  })

  it('draws a row’s tags the way the panels do, and none when they are switched off', async () => {
    const mounted = mountHome([
      savedDiffOf('Imported', { tags: ['imported', 'a', 'b', 'c', 'd'], from: 'Ana' })
    ])
    const meta = mounted.find('.home-row .row-2-meta')
    expect(meta.querySelector('.row-kind')?.textContent).toBe('Received · Plain text')
    expect(meta.querySelectorAll('.tag-word')).toHaveLength(3)
    expect(meta.querySelector('.tw-more')?.textContent).toBe('+1')
    useSettingsStore().showRowTags = false
    await mounted.settle()
    expect(mounted.findAll('.home-row .tag-word')).toEqual([])
  })

  it('opens a recent diff, saying so when it cannot', async () => {
    const mounted = mountHome([savedDiffOf('Release')])
    mounted.find('.home-row').click()
    await mounted.settle()
    expect(useDiffStore().notice).toBe(EXPIRED_NOTICE)
  })

  it('opens a pinned diff the same way', async () => {
    const mounted = mountHome([savedDiffOf('Starred', { favorite: true })])
    expect(headsIn(mounted)).toEqual(['Pinned'])
    mounted.find('.home-row').click()
    await mounted.settle()
    expect(useDiffStore().notice).toBe(EXPIRED_NOTICE)
  })

  it('draws fifty of a search’s matches and counts the rest, in a library of a thousand', () => {
    const entries = Array.from({ length: 1000 }, (_entry, place) =>
      savedDiffOf(`Release ${String(place)}`, { createdAt: 1000 - place })
    )
    const mounted = mountHome(entries, 'release')
    expect(mounted.findAll('.home-row')).toHaveLength(50)
    expect(namesIn(mounted, '.home-row')[0]).toBe('Release 0')
    expect(mounted.find('.home-more').textContent.trim()).toBe('950 more')
  })

  it('counts nothing when every match is drawn', () => {
    const mounted = mountHome([savedDiffOf('Release')], 'release')
    expect(mounted.findAll('.home-more')).toEqual([])
  })

  it('finds by search, trimmed and in any case', () => {
    const mounted = mountHome([savedDiffOf('Release')], ' RELEASE ')
    expect(headsIn(mounted)).toEqual(['Recent'])
    expect(mounted.findAll('.empty-note')).toEqual([])
  })

  it('finds a row by the kind, the format and the tags it shows, and a tool by its name', async () => {
    const entries = [
      savedDiffOf('Config', { format: 'json', createdAt: 2000 }),
      savedDiffOf('Notes', { tags: ['json-schema'], createdAt: 1000 }),
      savedDiffOf('From Ana', { from: 'Ana', favorite: true }),
      savedDiffOf('Plain')
    ]
    const mounted = mountHome(entries, 'json')
    useToolsStore().togglePin('json')
    useToolsStore().togglePin('regex')
    await mounted.settle()
    expect(namesIn(mounted, '.home-row')).toEqual(['Config', 'Notes'])
    expect(namesIn(mounted, '.home-pin')).toEqual(['JSON'])
    await mounted.setProps({ search: 'received' })
    expect(namesIn(mounted, '.home-row')).toEqual(['From Ana'])
    expect(mounted.findAll('.home-pin')).toEqual([])
  })
})
