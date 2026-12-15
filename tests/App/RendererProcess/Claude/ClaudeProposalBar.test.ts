import { describe, expect, it } from 'vitest'
import ClaudeProposalBar from '../../../../src/App/RendererProcess/Claude/ClaudeProposalBar.vue'
import { useClaudeStore } from '../../../../src/App/RendererProcess/Claude/useClaudeStore'
import { useDiffStore } from '../../../../src/App/RendererProcess/Comparison/useDiffStore'
import { useTabsStore } from '../../../../src/App/RendererProcess/Tabs/useTabsStore'
import { useUiStore } from '../../../../src/App/RendererProcess/Window/useUiStore'
import { mountComponent } from '../../../Shared/Ui/mountComponent'

type Bar = ReturnType<typeof mountComponent>

async function reviewIn(openTab: () => string | null): Promise<{ mounted: Bar; tabId: string }> {
  const mounted = mountComponent(ClaudeProposalBar, {})
  const tabId = openTab() ?? ''
  useClaudeStore().reviewing = { [tabId]: 'proposal-1' }
  await mounted.settle()
  return { mounted, tabId }
}

const comparisonTab = (): string | null => {
  useTabsStore().init()
  return useTabsStore().activeId
}

const snippetTab = (): string | null => useTabsStore().openSnippet({ id: null }, 'draft')

describe('ClaudeProposalBar', () => {
  it('accepts a proposed comparison by opening the save dialog', async () => {
    const { mounted } = await reviewIn(comparisonTab)
    mounted.find('.btn-primary').click()
    expect(useDiffStore().showSaveDialog).toBe(true)
    expect(useUiStore().snippetSaveRequest).toBe(0)
  })

  it('accepts a proposed snippet by asking its document to save', async () => {
    const { mounted } = await reviewIn(snippetTab)
    mounted.find('.btn-primary').click()
    expect(useUiStore().snippetSaveRequest).toBe(1)
    expect(useDiffStore().showSaveDialog).toBe(false)
  })

  it('closes the tab of a discarded proposal', async () => {
    const { mounted, tabId } = await reviewIn(snippetTab)
    mounted.find('.btn-ghost').click()
    expect(useTabsStore().tabs.map((tab) => tab.id)).not.toContain(tabId)
  })
})
