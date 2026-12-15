import { describe, expect, it } from 'vitest'
import MergeConflictsDialog from '../../../../src/App/RendererProcess/Merge/MergeConflictsDialog.vue'
import { useConflictsStore } from '../../../../src/App/RendererProcess/Merge/useConflictsStore'
import { mountComponent } from '../../../Shared/Ui/mountComponent'

describe('MergeConflictsDialog', () => {
  it('lists the app’s conflicted files and dismisses the app’s list', async () => {
    const mounted = mountComponent(MergeConflictsDialog, {})
    const conflicts = useConflictsStore()
    conflicts.rows = [
      { name: 'a.ts', dir: 'src', tally: 2, state: 'open' },
      { name: 'b.ts', dir: 'src', tally: 0, state: 'done' }
    ]
    conflicts.isOpen = true
    await mounted.settle()
    expect(mounted.find('[data-testid="conflicts-dialog"]').textContent).toContain('a.ts')
    mounted.find('.dialog-close').click()
    expect(conflicts.isOpen).toBe(false)
  })
})
