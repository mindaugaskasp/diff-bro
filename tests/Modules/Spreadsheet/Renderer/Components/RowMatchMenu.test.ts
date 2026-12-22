import { describe, expect, it } from 'vitest'
import RowMatchMenu from '../../../../../src/Modules/Spreadsheet/Renderer/Components/RowMatchMenu.vue'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'
import type { AlignedColumn } from '../../../../../src/Modules/Spreadsheet/Domain/SheetDiff/AlignedColumn'

const COLUMNS: readonly AlignedColumn[] = [
  { left: 0, right: 0, name: 'Account' },
  { left: null, right: 1, name: 'Added' },
  { left: 1, right: null, name: 'Dropped' },
  { left: 2, right: 2, name: '' }
]

type MenuProps = Parameters<typeof mountComponent<typeof RowMatchMenu>>[1]

async function openedMenu(
  props: Partial<MenuProps> = {}
): Promise<ReturnType<typeof mountComponent<typeof RowMatchMenu>>> {
  const mounted = mountComponent(RowMatchMenu, { columns: COLUMNS, keyColumns: [], ...props })
  mounted.find('[data-testid="row-match"]').click()
  await mounted.settle()
  return mounted
}

const choicesIn = (root: HTMLElement): string[] =>
  [...root.querySelectorAll('.key-list label')].map((label) => label.textContent.trim())

const checkedIn = (root: HTMLElement): boolean[] =>
  [...root.querySelectorAll<HTMLInputElement>('.key-list input')].map((box) => box.checked)

describe('RowMatchMenu', () => {
  it('stays shut until its button is pressed', () => {
    const { root } = mountComponent(RowMatchMenu, { columns: COLUMNS, keyColumns: [] })
    const button = root.querySelector('[data-testid="row-match"]')
    expect(button?.getAttribute('aria-expanded')).toBe('false')
    expect(button?.querySelector('.btn-count')).toBeNull()
    expect(root.querySelector('.popover')).toBeNull()
  })

  it('offers only the columns both sides have, by header or by letter', async () => {
    const { root } = await openedMenu()
    expect(root.querySelector('[data-testid="row-match"]')?.getAttribute('aria-expanded')).toBe(
      'true'
    )
    expect(choicesIn(root)).toEqual(['Account', 'C'])
    expect(root.querySelector('.popover-why.lead')?.textContent.trim()).toBe(
      'Rows pair by their whole contents. Re-sorting the file defeats that.'
    )
    expect(root.querySelector('.clear')).toBeNull()
  })

  it('ticks the key columns, counts them, and offers to go back to whole rows', async () => {
    const { root } = await openedMenu({ keyColumns: [3] })
    expect(checkedIn(root)).toEqual([false, true])
    expect(root.querySelector('.btn-count')?.textContent).toBe('1')
    expect(root.querySelector('.popover-why.lead')?.textContent.trim()).toBe(
      'Rows pair by the ticked columns, wherever they sit in the file.'
    )
    expect(root.querySelector('.clear')?.textContent.trim()).toBe('Back to whole-row matching')
  })

  it('asks to toggle the column ticked, and to clear the keys', async () => {
    const mounted = await openedMenu({ keyColumns: [0] })
    const boxes = mounted.root.querySelectorAll<HTMLInputElement>('.key-list input')
    boxes[1]?.click()
    boxes[0]?.click()
    mounted.find('.clear').click()
    expect(mounted.emissions('toggle')).toEqual([[3], [0]])
    expect(mounted.emissions('clear')).toEqual([[]])
  })

  it('says how many keys repeat, only when one does', async () => {
    const { root } = await openedMenu({ keyColumns: [0], duplicateKeys: 2 })
    const notes = [...root.querySelectorAll('.popover-why:not(.lead)')]
    expect(notes.map((note) => note.textContent.trim())).toEqual([
      '2 keys appear more than once — those rows pair in the order they appear'
    ])
    const quiet = await openedMenu({ keyColumns: [0] })
    expect(quiet.root.querySelectorAll('.popover-why:not(.lead)')).toHaveLength(0)
  })

  it('closes on Escape, and on a press that starts and ends on the backdrop', async () => {
    const mounted = await openedMenu()
    mounted
      .find('.anchor')
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await mounted.settle()
    expect(mounted.root.querySelector('.popover')).toBeNull()
    mounted.find('[data-testid="row-match"]').click()
    await mounted.settle()
    const backdrop = mounted.find('.popover-backdrop')
    backdrop.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    backdrop.click()
    await mounted.settle()
    expect(mounted.root.querySelector('.popover')).toBeNull()
  })

  it('closes when its button is pressed again', async () => {
    const mounted = await openedMenu()
    mounted.find('[data-testid="row-match"]').click()
    await mounted.settle()
    expect(mounted.root.querySelector('.popover')).toBeNull()
  })
})
