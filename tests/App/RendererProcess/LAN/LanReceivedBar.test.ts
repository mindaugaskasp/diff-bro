import { describe, expect, it } from 'vitest'
import LanReceivedBar from '../../../../src/App/RendererProcess/LAN/LanReceivedBar.vue'
import { useLanStore } from '../../../../src/App/RendererProcess/LAN/useLanStore'
import { useDiffStore } from '../../../../src/App/RendererProcess/Comparison/useDiffStore'
import { useTabsStore } from '../../../../src/App/RendererProcess/Tabs/useTabsStore'
import { useUiStore } from '../../../../src/App/RendererProcess/Window/useUiStore'
import { mountComponent } from '../../../Shared/Ui/mountComponent'

type Bar = ReturnType<typeof mountComponent>

async function receivedIn(openTab: () => string | null): Promise<{ mounted: Bar; tabId: string }> {
  const mounted = mountComponent(LanReceivedBar, {})
  const tabId = openTab() ?? ''
  useLanStore().received = { [tabId]: { from: 'Ana', expiresAt: Date.now() + 60_000 } }
  await mounted.settle()
  return { mounted, tabId }
}

const comparisonTab = (): string | null => {
  useTabsStore().init()
  return useTabsStore().activeId
}

const snippetTab = (): string | null => useTabsStore().openSnippet({ id: null }, 'draft')

describe('LanReceivedBar', () => {
  it('saves a received comparison through the save dialog', async () => {
    const { mounted } = await receivedIn(comparisonTab)
    mounted.find('.btn-primary').click()
    expect(useDiffStore().showSaveDialog).toBe(true)
    expect(useUiStore().snippetSaveRequest).toBe(0)
  })

  it('saves a received snippet by asking its document to save', async () => {
    const { mounted } = await receivedIn(snippetTab)
    mounted.find('.btn-primary').click()
    expect(useUiStore().snippetSaveRequest).toBe(1)
    expect(useDiffStore().showSaveDialog).toBe(false)
  })

  it('closes the tab of what is discarded', async () => {
    const { mounted, tabId } = await receivedIn(snippetTab)
    mounted.find('.btn-ghost').click()
    expect(useTabsStore().tabs.map((tab) => tab.id)).not.toContain(tabId)
  })
})
