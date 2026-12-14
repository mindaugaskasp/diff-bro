import { describe, expect, it } from 'vitest'
import SnippetFormatConfirm from '../../../../../src/Modules/Snippets/Renderer/Editor/SnippetFormatConfirm.vue'
import { MOD } from '../../../../../src/Shared/Ui/Keyboard/mod'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'

const buttonNamed = (root: HTMLElement, name: string): HTMLButtonElement | undefined =>
  [...root.ownerDocument.querySelectorAll('button')].find(
    (found) => found.textContent.trim() === name
  )

describe('SnippetFormatConfirm', () => {
  it('asks under its title, naming the snippet and the undo shortcut', () => {
    const mounted = mountComponent(SnippetFormatConfirm, { name: 'deploy.sh' })
    expect(mounted.find('[role="dialog"]').getAttribute('aria-label')).toBe('Format this snippet?')
    expect(mounted.find('.dialog-note').textContent).toBe(
      `deploy.sh is saved. Formatting replaces its content; ${MOD}+Z undoes it.`
    )
  })

  it('names nothing when it is given no name', () => {
    const mounted = mountComponent(SnippetFormatConfirm, {})
    expect(mounted.find('.dialog-note').textContent).toBe(
      ` is saved. Formatting replaces its content; ${MOD}+Z undoes it.`
    )
  })

  it('confirms from Format', () => {
    const mounted = mountComponent(SnippetFormatConfirm, {})
    buttonNamed(mounted.root, 'Format')?.click()
    expect(mounted.emissions('confirm')).toEqual([[]])
    expect(mounted.emissions('cancel')).toEqual([])
  })

  it('cancels from Cancel, from the close button and from Escape', () => {
    const mounted = mountComponent(SnippetFormatConfirm, {})
    buttonNamed(mounted.root, 'Cancel')?.click()
    mounted.find('button.dialog-close').click()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(mounted.emissions('cancel')).toEqual([[], [], []])
    expect(mounted.emissions('confirm')).toEqual([])
  })
})
