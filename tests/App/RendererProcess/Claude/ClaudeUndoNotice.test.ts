import { describe, expect, it } from 'vitest'
import ClaudeUndoNotice from '../../../../src/App/RendererProcess/Claude/ClaudeUndoNotice.vue'
import { useClaudeStore } from '../../../../src/App/RendererProcess/Claude/useClaudeStore'
import { mountComponent } from '../../../Shared/Ui/mountComponent'

describe('ClaudeUndoNotice', () => {
  it('offers to undo what the app’s Claude store last settled', async () => {
    const mounted = mountComponent(ClaudeUndoNotice, {})
    useClaudeStore().undoable = {
      verb: 'discarded',
      count: 1,
      name: 'Retry helper',
      proposals: [{ id: 'one', name: 'Retry helper' }]
    }
    await mounted.settle()
    expect(mounted.find('.proposal-undo').textContent).toContain('Retry helper')
  })
})
