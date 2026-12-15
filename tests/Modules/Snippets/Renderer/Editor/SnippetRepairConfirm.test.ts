import { describe, expect, it } from 'vitest'
import SnippetRepairConfirm from '../../../../../src/Modules/Snippets/Renderer/Editor/SnippetRepairConfirm.vue'
import { MOD } from '../../../../../src/Shared/Ui/Keyboard/mod'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'

const buttonNamed = (root: HTMLElement, name: string): HTMLButtonElement | undefined =>
  [...root.ownerDocument.querySelectorAll('button')].find(
    (found) => found.textContent.trim() === name
  )

describe('SnippetRepairConfirm', () => {
  it('asks under its title, naming the snippet and the undo shortcut', () => {
    const mounted = mountComponent(SnippetRepairConfirm, { name: 'deploy.sh' })
    expect(mounted.find('[role="dialog"]').getAttribute('aria-label')).toBe('Repair this snippet?')
    expect(mounted.find('.dialog-note').textContent).toBe(
      `deploy.sh is saved. Repairing replaces its content; ${MOD}+Z undoes it.`
    )
  })

  it('names nothing when it is given no name', () => {
    const mounted = mountComponent(SnippetRepairConfirm, {})
    expect(mounted.find('.dialog-note').textContent).toBe(
      ` is saved. Repairing replaces its content; ${MOD}+Z undoes it.`
    )
  })

  it('confirms from Repair', () => {
    const mounted = mountComponent(SnippetRepairConfirm, {})
    buttonNamed(mounted.root, 'Repair')?.click()
    expect(mounted.emissions('confirm')).toEqual([[]])
    expect(mounted.emissions('cancel')).toEqual([])
  })

  it('cancels from Cancel, from the close button and from Escape', () => {
    const mounted = mountComponent(SnippetRepairConfirm, {})
    buttonNamed(mounted.root, 'Cancel')?.click()
    mounted.find('button.dialog-close').click()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(mounted.emissions('cancel')).toEqual([[], [], []])
    expect(mounted.emissions('confirm')).toEqual([])
  })
})
