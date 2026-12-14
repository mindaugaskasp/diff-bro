import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { lanDesk } from '../../../../src/App/RendererProcess/LAN/lanDesk'
import { useTabsStore } from '../../../../src/App/RendererProcess/Tabs/useTabsStore'

const OPENING = { snapshot: { pasteLeft: 'a' }, title: 'From Ada', suggestedTags: ['from:Ada'] }

beforeEach(() => {
  setActivePinia(createPinia())
})

describe('lanDesk.openComparison', () => {
  it('opens what was sent in a tab that suggests its sender as a tag', () => {
    const tabs = useTabsStore()
    tabs.init()
    const id = lanDesk.openComparison(OPENING)
    const opened = tabs.tabs.find((tab) => tab.id === id)
    expect(Reflect.get(opened ?? {}, 'suggestedTags')).toEqual(['from:Ada'])
  })

  it('answers no tab when the tabs refuse one', () => {
    const tabs = useTabsStore()
    tabs.init()
    vi.spyOn(tabs, 'open').mockReturnValue(null)
    expect(lanDesk.openComparison(OPENING)).toBeNull()
  })
})
