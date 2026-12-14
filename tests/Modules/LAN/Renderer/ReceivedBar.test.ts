import { describe, expect, it } from 'vitest'
import ReceivedBar from '../../../../src/Modules/LAN/Renderer/ReceivedBar.vue'
import type { ReceivedTab } from '../../../../src/Modules/LAN/Renderer/ReceivedTab'
import { mountComponent } from '../../../Shared/Ui/mountComponent'
import { type LanWorld, lanWorld } from './lanStoreFake'

const RECEIVED = { 'tab-1': { from: 'Ana', expiresAt: 1 }, 'tab-2': { from: 'Ben', expiresAt: 1 } }

type Shown = LanWorld & ReturnType<typeof mountComponent<typeof ReceivedBar>>

function shown(tab: ReceivedTab): Shown {
  const world = lanWorld()
  world.store.received = { ...RECEIVED }
  const { store, pinia } = world
  return { ...world, ...mountComponent(ReceivedBar, { store, tab }, { pinia }) }
}

const tabOf = (changes: Partial<ReceivedTab> = {}): ReceivedTab => ({
  tabId: 'tab-1',
  isSnippet: false,
  savedId: null,
  ...changes
})

describe('ReceivedBar', () => {
  it.each([
    ['no tab', tabOf({ tabId: null })],
    ['a tab that holds nothing received', tabOf({ tabId: 'tab-9' })]
  ])('shows nothing over %s', (_name, tab) => {
    expect(shown(tab).root.children).toHaveLength(0)
  })

  it('says who sent a comparison, and saves it as a diff', () => {
    const mounted = shown(tabOf())
    expect(mounted.find('.rb-text').textContent).toBe('From Ana')
    expect(mounted.find('[role="region"]').getAttribute('aria-label')).toBe('From Ana')
    mounted.find('.btn-primary').click()
    expect(mounted.find('.btn-primary').textContent.trim()).toBe('Save diff')
    expect(mounted.emissions('save')).toEqual([[]])
  })

  it('saves a snippet as a snippet', () => {
    expect(
      shown(tabOf({ isSnippet: true }))
        .find('.btn-primary')
        .textContent.trim()
    ).toBe('Save snippet')
  })

  it('forgets what it holds and closes the tab on discard', () => {
    const mounted = shown(tabOf())
    mounted.find('.btn-ghost').click()
    expect(Object.keys(mounted.store.received)).toEqual(['tab-2'])
    expect(mounted.emissions('close')).toEqual([['tab-1']])
  })

  it('forgets what it holds once the tab is saved, and not before', async () => {
    const mounted = shown(tabOf())
    await mounted.setProps({ tab: tabOf({ isSnippet: true }) })
    expect(Object.keys(mounted.store.received)).toEqual(['tab-1', 'tab-2'])
    await mounted.setProps({ tab: tabOf({ savedId: 'saved-1' }) })
    expect(Object.keys(mounted.store.received)).toEqual(['tab-2'])
    expect(mounted.root.children).toHaveLength(0)
  })

  it('forgets nothing when a tab that held nothing received is saved', async () => {
    const mounted = shown(tabOf({ tabId: 'tab-9' }))
    await mounted.setProps({ tab: tabOf({ tabId: 'tab-9', savedId: 'saved-1' }) })
    expect(Object.keys(mounted.store.received)).toEqual(['tab-1', 'tab-2'])
  })
})
