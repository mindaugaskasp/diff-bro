import { describe, expect, it } from 'vitest'
import { isoDate } from '../../../../../src/Modules/Snippets/Domain/Template/isoDate'
import SnippetNameHint from '../../../../../src/Modules/Snippets/Renderer/Template/SnippetNameHint.vue'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'

interface Widths {
  readonly typed: number
  readonly hint: number
  readonly field: number
}

const giveWidth = (element: Element, property: string, width: number): void => {
  Object.defineProperty(element, property, { configurable: true, get: () => width })
}

// jsdom lays nothing out, so the field is given the widths a browser would measure.
function layOut(field: HTMLElement, widths: Widths): void {
  const typed = document.createElement('span')
  typed.className = 'ghost-typed'
  field.prepend(typed)
  giveWidth(typed, 'offsetWidth', widths.typed)
  giveWidth(field, 'clientWidth', widths.field)
  const hint = field.querySelector('.name-templates')
  if (hint) giveWidth(hint, 'offsetWidth', widths.hint)
}

const isClipped = (root: HTMLElement): boolean | undefined =>
  root.querySelector('.name-templates')?.classList.contains('clipped')

describe('SnippetNameHint', () => {
  it('shows nothing for a name with no template tag', () => {
    const { root } = mountComponent(SnippetNameHint, { name: 'Release notes', locale: 'en' })
    expect(root.querySelector('.name-templates')).toBeNull()
  })

  it('shows nothing for no name at all', () => {
    const { root } = mountComponent(SnippetNameHint, { locale: 'en' })
    expect(root.innerHTML).not.toContain('Saves as')
  })

  it('previews what a name with a tag saves as', async () => {
    const mounted = mountComponent(SnippetNameHint, { name: 'Notes {{today}}', locale: 'en' })
    await mounted.settle()
    expect(mounted.find('.preview').textContent).toBe(`Saves as Notes ${isoDate(new Date())}`)
    expect(isClipped(mounted.root)).toBe(false)
  })

  it('stays whole while it clears what is typed, and is clipped once it would overlap', async () => {
    const mounted = mountComponent(SnippetNameHint, { name: 'A {{year}}', locale: 'en' })
    await mounted.settle()
    layOut(mounted.root, { typed: 40, hint: 100, field: 172 })
    await mounted.setProps({ name: 'Ab {{year}}' })
    await mounted.settle()
    expect(isClipped(mounted.root)).toBe(false)
    layOut(mounted.root, { typed: 41, hint: 100, field: 172 })
    await mounted.setProps({ name: 'Abc {{year}}' })
    await mounted.settle()
    expect(isClipped(mounted.root)).toBe(true)
  })
})
