import { describe, expect, it } from 'vitest'
import ClaudeProposalsGroup from '../../../../src/App/RendererProcess/Claude/ClaudeProposalsGroup.vue'
import { useClaudeStore } from '../../../../src/App/RendererProcess/Claude/useClaudeStore'
import { useTabsStore } from '../../../../src/App/RendererProcess/Tabs/useTabsStore'
import { mountComponent } from '../../../Shared/Ui/mountComponent'

type Shown = ReturnType<typeof mountComponent>

const proposal = (
  id: string,
  kind: string
): ReturnType<typeof useClaudeStore>['inbox'][number] => ({
  id,
  kind,
  createdAt: 0,
  expiresAt: 0,
  name: `${kind} ${id}`,
  note: '',
  language: null,
  tags: []
})

function mountGroup(kind: 'snippet' | 'comparison'): Shown {
  const mounted = mountComponent(ClaudeProposalsGroup, { kind })
  useClaudeStore().inbox = [proposal('one', 'snippet'), proposal('two', 'comparison')]
  return mounted
}

const openRows = (mounted: Shown): string[] =>
  mounted.findAll('.pg-row.open').map((row) => row.textContent.trim())

describe('ClaudeProposalsGroup', () => {
  it('shows only the proposals of its kind', async () => {
    const mounted = mountGroup('comparison')
    await mounted.settle()
    expect(mounted.findAll('.row-2-name').map((name) => name.textContent)).toEqual([
      'comparison two'
    ])
  })

  it('marks the proposal the tab on screen is reviewing', async () => {
    const mounted = mountGroup('snippet')
    useTabsStore().init()
    useClaudeStore().reviewing = { [useTabsStore().activeId ?? '']: 'one' }
    await mounted.settle()
    expect(openRows(mounted)).toEqual(['snippet one'])
  })

  it('marks none while no tab is on screen', async () => {
    const mounted = mountGroup('snippet')
    useClaudeStore().reviewing = { '': 'one' }
    await mounted.settle()
    expect(openRows(mounted)).toEqual([])
  })
})
