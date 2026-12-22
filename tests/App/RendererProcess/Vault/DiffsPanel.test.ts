import { beforeEach, describe, expect, it } from 'vitest'
import DiffsPanel from '../../../../src/App/RendererProcess/Vault/DiffsPanel.vue'
import { useUiStore } from '../../../../src/App/RendererProcess/Window/useUiStore'
import { type Mounted, type PropsOf, mountComponent } from '../../../Shared/Ui/mountComponent'
import { savedDiffOf } from './savedDiffOf'

type Shown = Mounted<PropsOf<typeof DiffsPanel>>
import { piniaHolding, sectionBridge } from './sectionHarness'

const ENTRIES = [
  savedDiffOf('first', { tags: ['work'] }),
  savedDiffOf('second'),
  savedDiffOf('sent', { from: 'Ana' })
]

const api = {
  ...sectionBridge().api,
  onInboxChanged: (): void => undefined,
  inboxList: (): ReturnType<Window['api']['inboxList']> => Promise.resolve({ ok: true, value: [] })
}

beforeEach(() => {
  localStorage.clear()
})

function mountPanel(lastCreatedRowId: string | null = null): Shown {
  const pinia = piniaHolding(ENTRIES)
  useUiStore().lastCreatedRowId = lastCreatedRowId
  return mountComponent(DiffsPanel, {}, { api, pinia })
}

const shownSection = (mounted: Shown): string | undefined =>
  mounted.find('.diffs-panel > section').dataset['section']

const switchLabels = (mounted: Shown): string[] =>
  mounted.findAll('.whose-opt').map((option) => option.textContent.trim())

describe('DiffsPanel', () => {
  it('opens on your own diffs, the switch counting both sides', () => {
    const mounted = mountPanel()
    expect(shownSection(mounted)).toBe('saved')
    expect(switchLabels(mounted)).toEqual(['Mine 2', 'Received 1'])
  })

  it('switches to the diffs others sent, and back', async () => {
    const mounted = mountPanel()
    mounted.findAll('.whose-opt')[1]?.click()
    await mounted.settle()
    expect(shownSection(mounted)).toBe('external')
    expect(mounted.find('li.diff .name').textContent).toBe('sent')
    mounted.findAll('.whose-opt')[0]?.click()
    await mounted.settle()
    expect(shownSection(mounted)).toBe('saved')
  })

  it('opens on the side a diff just received lands in', () => {
    expect(shownSection(mountPanel('sent'))).toBe('external')
  })

  it('follows a diff just saved back to your side', async () => {
    const mounted = mountPanel('sent')
    useUiStore().lastCreatedRowId = 'second'
    await mounted.settle()
    expect(shownSection(mounted)).toBe('saved')
  })

  it('stays where it is for a mark it holds no diff for', async () => {
    const mounted = mountPanel('sent')
    useUiStore().lastCreatedRowId = 'a snippet'
    await mounted.settle()
    expect(shownSection(mounted)).toBe('external')
  })

  it('asks to manage a tag from its section', () => {
    const mounted = mountPanel()
    mounted.find('.ts-head[data-path="work"]').dispatchEvent(new MouseEvent('contextmenu'))
    expect(mounted.emissions('manageTag')).toEqual([
      [{ path: 'work', anchor: { left: 0, top: 0, bottom: 0 } }]
    ])
  })
})
