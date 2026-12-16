import { describe, expect, it } from 'vitest'
import ViewOptionsMenu from '../../../../../src/Modules/Comparison/Renderer/Components/ViewOptionsMenu.vue'
import { fileAt, openComparison } from '../../../../Characterisation/Comparison/storeSubject'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'

type Store = ReturnType<typeof openComparison>['typed']

const textOf = (element: Element): string => element.textContent.replaceAll(/\s+/g, ' ').trim()

function storeOf(left: string, right: string): Store {
  const { typed: store } = openComparison()
  store.receive('left', fileAt(left, left.endsWith('.json') ? '{"a":1}' : 'text'))
  store.receive('right', fileAt(right, right.endsWith('.json') ? '{"a":2}' : 'text'))
  return store
}

const rowsOf = (menu: ReturnType<typeof mountComponent>): HTMLElement[] =>
  menu.findAll('.popover-row')

describe('ViewOptionsMenu', () => {
  it('opens on its button and lists only the toggles a text comparison has', async () => {
    const menu = mountComponent(ViewOptionsMenu, { store: storeOf('a.txt', 'b.txt') })
    const button = menu.find('button.btn')
    expect(button.classList.contains('btn-square')).toBe(true)
    button.click()
    await menu.settle()
    expect(button.getAttribute('aria-expanded')).toBe('true')
    expect(rowsOf(menu).map(textOf)).toEqual(['Split view', 'Ignore whitespace'])
    expect(menu.root.querySelector('input:disabled')).toBeNull()
  })

  it('leads with the structure toggle when the two sides have a structure', async () => {
    const menu = mountComponent(ViewOptionsMenu, { store: storeOf('a.json', 'b.json') })
    menu.find('button.btn').click()
    await menu.settle()
    expect(rowsOf(menu).map(textOf)).toEqual(['Structure', 'Split view', 'Ignore whitespace'])
  })

  it('cannot open while nothing applies', () => {
    const menu = mountComponent(ViewOptionsMenu, { store: openComparison().typed })
    expect(menu.find('button.btn').hasAttribute('disabled')).toBe(true)
  })

  it('turns an option on and counts the ones changed from their default', async () => {
    const store = storeOf('a.json', 'b.json')
    const menu = mountComponent(ViewOptionsMenu, { store })
    menu.find('button.btn').click()
    await menu.settle()
    const whitespace = (): HTMLInputElement | null | undefined =>
      rowsOf(menu)
        .find((row) => textOf(row) === 'Ignore whitespace')
        ?.querySelector('input')
    whitespace()?.click()
    await menu.settle()
    expect(store.ignoreTrimWhitespace).toBe(true)
    expect(menu.find('.btn-count').textContent).toBe('1')
    whitespace()?.click()
    await menu.settle()
    expect(store.ignoreTrimWhitespace).toBe(false)
  })

  it('closes from the backdrop', async () => {
    const menu = mountComponent(ViewOptionsMenu, { store: storeOf('a.txt', 'b.txt') })
    menu.find('button.btn').click()
    await menu.settle()
    const backdrop = menu.find('.popover-backdrop')
    backdrop.dispatchEvent(new Event('pointerdown'))
    backdrop.click()
    await menu.settle()
    expect(menu.root.querySelector('.popover')).toBeNull()
  })

  it('closes on Escape, and ignores other keys', async () => {
    const menu = mountComponent(ViewOptionsMenu, { store: storeOf('a.txt', 'b.txt') })
    menu.find('button.btn').click()
    await menu.settle()
    const anchor = menu.find('.anchor')
    anchor.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    await menu.settle()
    expect(menu.root.querySelector('.popover')).not.toBeNull()
    anchor.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await menu.settle()
    expect(menu.root.querySelector('.popover')).toBeNull()
  })
})
