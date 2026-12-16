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

describe('HomePanel, an empty library', () => {
  it('says it is empty, and offers no tools', () => {
    const mounted = mountHome([])
    expect(headsIn(mounted)).toEqual([])
    expect(mounted.findAll('.tile')).toEqual([])
    const note = mounted.find('.empty-note')
    expect(note.textContent.trim()).toBe('Empty')
    expect(note.querySelector('svg.app-icon')).not.toBeNull()
    expect(mounted.findAll('.home-empty')).toEqual([])
  })

  it('says when a search matches nothing', () => {
    const mounted = mountHome([savedDiffOf('Release')], 'nothing like it')
    expect(headsIn(mounted)).toEqual([])
    expect(mounted.find('.home-empty').textContent).toBe('Nothing matches that search.')
    expect(mounted.findAll('.empty-note')).toEqual([])
  })
})

describe('HomePanel, the library', () => {
  it('pins starred diffs and pinned tools, deletable only when they are yours to delete', async () => {
    const mounted = mountHome([
      savedDiffOf('Starred', { favorite: true }),
      savedDiffOf('From Ana', { favorite: true, from: 'Ana' })
    ])
    useToolsStore().togglePin('json')
    await mounted.settle()
    expect(namesIn(mounted, '.home-pin')).toEqual(['Starred', 'From Ana', 'JSON'])
    expect(mounted.findAll('.home-pin .home-delete')).toHaveLength(2)
    expect(mounted.find('.home-pin .tile').dataset['tip']).toBe('Starred')
  })

  it('opens a pinned tool', async () => {
    const mounted = mountHome([])
    useToolsStore().togglePin('json')
    await mounted.settle()
    expect(mounted.findAll('.empty-note')).toEqual([])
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
    expect(mounted.find('.home-row .home-age').textContent).toBe('now')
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
    mounted.find('.home-pin .tile').click()
    await mounted.settle()
    expect(useDiffStore().notice).toBe(EXPIRED_NOTICE)
  })

  it('finds by search, trimmed and in any case', () => {
    const mounted = mountHome([savedDiffOf('Release')], ' RELEASE ')
    expect(headsIn(mounted)).toEqual(['Recent'])
    expect(mounted.findAll('.empty-note')).toEqual([])
  })
})
