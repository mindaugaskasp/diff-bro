import { describe, expect, it } from 'vitest'
import ConflictRow from '../../../../src/Modules/Merge/Renderer/ConflictRow.vue'
import type { Row } from '../../../../src/Modules/Merge/Renderer/ConflictsStore'
import { mountComponent } from '../../../Shared/Ui/mountComponent'
import { row } from './mergeScene'

const textAt = (element: HTMLElement, selector: string): string =>
  element.querySelector(selector)?.textContent.trim() ?? ''

function shown(given: Row, flags: { isSelected?: boolean; isBusy?: boolean } = {}): HTMLElement {
  return mountComponent(ConflictRow, { row: given, ...flags }).find('.cf-row')
}

describe('ConflictRow', () => {
  it('names an open file at the repository root, its conflicts and both sides to take', () => {
    const element = shown(row('a.txt'))
    expect(textAt(element, '.cf-name')).toBe('a.txt')
    expect(textAt(element, '.cf-dir')).toBe('repository root')
    expect(textAt(element, '.cf-state')).toBe('1 conflict')
    expect(element.querySelectorAll('.cf-take button')).toHaveLength(2)
    expect(element.getAttribute('aria-selected')).toBe('false')
  })

  it('says a resolved file is resolved and offers no side', () => {
    const element = shown({ ...row('b.txt', 'done'), dir: 'src/lib' })
    expect(textAt(element, '.cf-dir')).toBe('src/lib')
    expect(textAt(element, '.cf-state')).toBe('Resolved')
    expect(element.querySelector('.cf-take')).toBeNull()
  })

  it('offers a side for a binary file it cannot open', () => {
    const element = shown(row('c.bin', 'blocked'), { isSelected: true, isBusy: true })
    expect(textAt(element, '.cf-state')).toBe('Binary — pick a side')
    expect(element.classList.contains('selected')).toBe(true)
    const buttons = [...element.querySelectorAll('button')]
    expect(buttons.map((button) => button.disabled)).toEqual([true, true])
  })

  it('asks to open the row on a click, and to take a side without opening it', () => {
    const mounted = mountComponent(ConflictRow, { row: row('a.txt') })
    for (const selector of ['.cf-row', '.cf-row', '[data-testid="conflict-ours-a.txt"]']) {
      mounted.find(selector).click()
    }
    mounted.find('[data-testid="conflict-ours-a.txt"]').click()
    mounted.find('[data-testid="conflict-theirs-a.txt"]').click()
    mounted.find('[data-testid="conflict-theirs-a.txt"]').click()
    expect(mounted.emissions('pick')).toEqual([[], []])
    expect(mounted.emissions('take')).toEqual([['ours'], ['ours'], ['theirs'], ['theirs']])
  })
})
