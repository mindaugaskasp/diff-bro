import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { onboardingShell } from '../../../../src/App/RendererProcess/Onboarding/onboardingShell'
import { prepareTip } from '../../../../src/App/RendererProcess/Onboarding/prepareTip'
import { useSettingsStore } from '../../../../src/App/RendererProcess/Settings/useSettingsStore'

beforeEach(() => {
  setActivePinia(createPinia())
  localStorage.clear()
})

const filteredSidebar = (panel: string): ReturnType<typeof useSettingsStore> => {
  const settings = useSettingsStore()
  settings.setSidebarCollapsed(true)
  settings.setSidebarPanel(panel)
  Object.assign(onboardingShell(), { sidebarQuery: 'kube', sidebarTags: ['ops'] })
  return settings
}

describe('a tip whose Show me needs nothing opened', () => {
  it('leaves the sidebar as it is', () => {
    const settings = filteredSidebar('tools')
    prepareTip(undefined)
    expect([settings.sidebarCollapsed, settings.sidebarPanel]).toEqual([true, 'tools'])
  })
})

describe('a tip about snippets', () => {
  it('opens the Snippets panel with nothing filtering it', () => {
    const settings = filteredSidebar('diffs')
    prepareTip('snippets')
    const { sidebarQuery, sidebarTags } = onboardingShell()
    expect([settings.sidebarCollapsed, settings.sidebarPanel, sidebarQuery, sidebarTags]).toEqual([
      false,
      'snippets',
      '',
      []
    ])
  })
})

describe('a tip about searching', () => {
  it('keeps a panel that searches, and its filter', () => {
    const settings = filteredSidebar('diffs')
    prepareTip('search')
    expect([
      settings.sidebarCollapsed,
      settings.sidebarPanel,
      onboardingShell().sidebarQuery
    ]).toEqual([false, 'diffs', 'kube'])
  })

  it('moves to Snippets from a panel that does not search', () => {
    const settings = filteredSidebar('tools')
    prepareTip('search')
    expect(settings.sidebarPanel).toBe('snippets')
  })
})
