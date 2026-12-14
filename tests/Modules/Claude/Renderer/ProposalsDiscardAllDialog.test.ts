import { describe, expect, it } from 'vitest'
import ProposalsDiscardAllDialog from '../../../../src/Modules/Claude/Renderer/ProposalsDiscardAllDialog.vue'
import { mountComponent } from '../../../Shared/Ui/mountComponent'

const dialogFor = (
  count: number
): ReturnType<typeof mountComponent<typeof ProposalsDiscardAllDialog>> =>
  mountComponent(ProposalsDiscardAllDialog, { count })

describe('ProposalsDiscardAllDialog', () => {
  it('asks before discarding, and counts what would go', () => {
    const dialog = dialogFor(3)
    expect(dialog.find('.dialog').getAttribute('aria-label')).toBe('Discard all proposals?')
    expect(dialog.find('.dialog-note').textContent).toBe(
      '3 proposals from Claude will be discarded.'
    )
  })

  it('confirms with its primary button', () => {
    const dialog = dialogFor(2)
    dialog.find('.btn-primary').click()
    expect(dialog.emissions('confirm')).toEqual([[]])
    expect(dialog.emissions('cancel')).toEqual([])
  })

  it('cancels from Cancel, from the close button and from Escape', () => {
    const dialog = dialogFor(2)
    dialog.find('.btn-ghost').click()
    dialog.find('.dialog-close').click()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(dialog.emissions('cancel')).toEqual([[], [], []])
    expect(dialog.emissions('confirm')).toEqual([])
  })
})
