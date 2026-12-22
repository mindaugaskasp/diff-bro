import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { type Ref, h, ref } from 'vue'
import type { WireSheet } from '../../../../../src/Modules/Spreadsheet/Contract/WireSheetSchema'
import SpreadsheetDiffViewer from '../../../../../src/Modules/Spreadsheet/Renderer/Components/SpreadsheetDiffViewer.vue'
import type { GridViewerDesk } from '../../../../../src/Modules/Spreadsheet/Renderer/GridViewerDesk'
import type { ChangeStepRequest } from '../../../../../src/Shared/Ports/ChangeStepRequest'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'

interface Grids {
  readonly left: readonly unknown[]
  readonly right: readonly unknown[]
}

interface Desk extends GridViewerDesk {
  readonly grids: () => Grids
  readonly captured: Ref<Element | null>[]
  readonly cleared: number[]
  readonly exported: { count: number; text: string }[]
  readonly asked: Ref<ChangeStepRequest | null>
}

function deskShowing(left: readonly unknown[], right: readonly unknown[]): Desk {
  const desk: Desk = {
    captured: [],
    cleared: [],
    exported: [],
    asked: ref(null),
    stepRequest: () => desk.asked.value,
    grids: () => ({ left, right }),
    zoom: () => 1.5,
    captureRegion: (box) => {
      desk.captured.push(box)
    },
    clearLineStats: () => {
      desk.cleared.push(1)
    },
    exportRegister: async (register) => {
      desk.exported.push(register)
      await Promise.resolve()
    }
  }
  return desk
}

const LEDGER: WireSheet = {
  name: 'Ledger',
  rows: [
    ['Account', 'Amount'],
    ['1001', 500],
    ['1002', 300]
  ],
  cells: [[2, 1, { f: 'B2-200', n: 'R[-1]C-200' }]]
}

const LEDGER_EDITED: WireSheet = {
  name: 'Ledger',
  rows: [
    ['Account', 'Amount'],
    ['1002', 300],
    ['1001', 500.004]
  ]
}

const NOTES: WireSheet = { name: 'Notes', rows: [['hello']] }

const PRICE: WireSheet = { name: 'Price', rows: [['Tea', 1]] }
const PRICE_DRIFTED: WireSheet = { name: 'Price', rows: [['Tea', 1.004]] }

const STOCK: WireSheet = {
  name: 'Stock',
  rows: [
    ['id', 'qty', 'bin'],
    ['a', 1, 'x'],
    ['b', 2, 'y']
  ]
}
const STOCK_EDITED: WireSheet = {
  name: 'Stock',
  rows: [
    ['id', 'qty', 'bin'],
    ['a', 1, 'x'],
    ['b', 5, 'q'],
    ['c', 9, 'r']
  ]
}

const tallSheet = (drift: number): WireSheet => ({
  name: 'Tall',
  rows: Array.from({ length: 500 }, (_unused, row) => [
    `id-${String(row)}`,
    row === 3 || row === 450 ? row + drift : row
  ])
})

type Viewer = ReturnType<typeof mountComponent<typeof SpreadsheetDiffViewer>>

async function viewerOf(desk: Desk): Promise<Viewer> {
  const mounted = mountComponent(
    SpreadsheetDiffViewer,
    { desk },
    {
      slots: {
        labels: () => h('span', { class: 'names' }, 'left ↔ right'),
        origin: () => h('i', { class: 'origin' }, 'from Ana')
      }
    }
  )
  await mounted.settle()
  return mounted
}

const buttonNamed = (root: HTMLElement, name: string): HTMLButtonElement => {
  const found = [...root.querySelectorAll('button')].find(
    (button) => button.textContent.trim() === name
  )
  if (!found) throw new Error(`no button named ${name}`)
  return found
}

const cellsShown = (root: HTMLElement, side: number): string[] =>
  [...(root.querySelectorAll('table.grid')[side]?.querySelectorAll('tbody td') ?? [])].map((cell) =>
    cell.textContent.trim()
  )

const shownCells = vi.fn()

beforeEach(() => {
  shownCells.mockClear()
  Object.defineProperty(Element.prototype, 'scrollIntoView', {
    configurable: true,
    value: shownCells
  })
})

afterEach(() => {
  Reflect.deleteProperty(Element.prototype, 'scrollIntoView')
})

describe('SpreadsheetDiffViewer', () => {
  it('draws both grids of the first sheet in one box, offered for the picture', async () => {
    const desk = deskShowing([LEDGER], [LEDGER_EDITED])
    const { root } = await viewerOf(desk)
    expect(desk.cleared).toEqual([1])
    const box = root.querySelector('.grids')
    expect(desk.captured.map((offered) => offered.value)).toEqual([box])
    expect(box?.getAttribute('style')).toContain('--grid-row-h: 36px')
    expect(root.querySelectorAll('table.grid')).toHaveLength(2)
    expect(root.querySelector('.names')?.textContent).toBe('left ↔ right')
    expect(root.querySelector('.status-band > .origin + .band-end')).not.toBeNull()
    expect(cellsShown(root, 1)).toContain('500.004')
  })

  it('says every sheet matches, and offers no register, when nothing differs', async () => {
    const { root } = await viewerOf(deskShowing([NOTES], [NOTES]))
    expect(root.querySelector('.identical-row')?.textContent.trim()).toBe(
      'No differences — every sheet matches'
    )
    expect(buttonNamed(root, 'Register').disabled).toBe(true)
  })

  it('hands over the register of every change, counted without its header', async () => {
    const desk = deskShowing([LEDGER], [LEDGER_EDITED])
    const { root } = await viewerOf(desk)
    expect(root.querySelector('.identical-row')).toBeNull()
    buttonNamed(root, 'Register').click()
    await Promise.resolve()
    expect(desk.exported).toHaveLength(1)
    expect(desk.exported[0]?.count).toBeGreaterThan(0)
    expect(desk.exported[0]?.text.split('\n')).toHaveLength((desk.exported[0]?.count ?? 0) + 1)
  })

  it('forgives the drift a tolerance allows', async () => {
    const mounted = await viewerOf(deskShowing([PRICE], [PRICE_DRIFTED]))
    const isIdentical = (): boolean => mounted.root.querySelector('.identical-row') !== null
    expect(isIdentical()).toBe(false)
    mounted.find('[data-value="abs"]').click()
    await mounted.settle()
    expect(isIdentical()).toBe(true)
  })

  it('asks for a custom tolerance only when chosen, in the unit picked', async () => {
    const mounted = await viewerOf(deskShowing([PRICE], [PRICE_DRIFTED]))
    const isIdentical = (): boolean => mounted.root.querySelector('.identical-row') !== null
    expect(mounted.root.querySelector('.tol-value')).toBeNull()
    mounted.find('[data-value="custom"]').click()
    await mounted.settle()
    const typed = mounted.find('.tol-value', HTMLInputElement)
    typed.value = '0.01'
    typed.dispatchEvent(new Event('input'))
    await mounted.settle()
    expect(isIdentical()).toBe(false)
    mounted.find('.seg.compact [data-value="abs"]').click()
    await mounted.settle()
    expect(isIdentical()).toBe(true)
  })

  it('shows the formulas behind the values when asked, and back again', async () => {
    const mounted = await viewerOf(deskShowing([LEDGER], [LEDGER]))
    const formulas = buttonNamed(mounted.root, 'Formulas')
    expect(formulas.dataset['tip']).toBe('Show formulas, not results')
    formulas.click()
    await mounted.settle()
    expect(formulas.classList.contains('active')).toBe(true)
    expect(formulas.dataset['tip']).toBe('Back to the values each formula produced')
    expect(cellsShown(mounted.root, 0)).toContain('=B2-200')
    formulas.click()
    await mounted.settle()
    expect(cellsShown(mounted.root, 0)).not.toContain('=B2-200')
  })

  it('offers formulas only where a sheet holds one', async () => {
    const { root } = await viewerOf(deskShowing([NOTES], [NOTES]))
    expect(
      [...root.querySelectorAll('button')].map((button) => button.textContent.trim())
    ).not.toContain('Formulas')
  })

  it('pairs rows by the key column ticked, and goes back to whole rows', async () => {
    const mounted = await viewerOf(deskShowing([LEDGER], [LEDGER_EDITED]))
    mounted.find('[data-testid="row-match"]').click()
    await mounted.settle()
    mounted.find('.key-list input').click()
    await mounted.settle()
    expect(mounted.find('.btn-count').textContent).toBe('1')
    mounted.find('.popover .clear').click()
    await mounted.settle()
    expect(mounted.root.querySelector('.btn-count')).toBeNull()
  })

  it('moves to the sheet a tab names, where a one-sided sheet offers no row matching', async () => {
    const mounted = await viewerOf(deskShowing([LEDGER, NOTES], [LEDGER]))
    expect(mounted.root.querySelector('[data-testid="row-match"]')).not.toBeNull()
    mounted.findAll('[role="tab"]')[1]?.click()
    await mounted.settle()
    expect(mounted.find('[role="tab"][aria-selected="true"]').textContent).toContain('Notes')
    expect(mounted.root.querySelector('[data-testid="row-match"]')).toBeNull()
    expect(mounted.find('.status-band .only').textContent.trim()).toBe(
      '“Notes” is only in the left file'
    )
  })

  it('lights the row hovered in either grid on both, until the pointer leaves the box', async () => {
    const mounted = await viewerOf(deskShowing([LEDGER], [LEDGER_EDITED]))
    const hoveredCount = (): number => mounted.root.querySelectorAll('tr.hover').length
    mounted.root
      .querySelectorAll('table.grid')[1]
      ?.querySelectorAll('tbody tr')[1]
      ?.dispatchEvent(new MouseEvent('mouseenter'))
    await mounted.settle()
    expect(hoveredCount()).toBe(2)
    mounted.find('.grids').dispatchEvent(new MouseEvent('mouseleave'))
    await mounted.settle()
    expect(hoveredCount()).toBe(0)
  })

  it('draws no grid while neither side holds a sheet', async () => {
    const { root } = await viewerOf(deskShowing([null, 'Sheet1'], [{ name: 7 }]))
    expect(root.querySelector('.grids')).toBeNull()
    expect(root.querySelectorAll('[role="tab"]')).toHaveLength(0)
    expect(root.querySelector('.status-band')?.textContent).toContain('0 rows')
  })

  it('stands on the first change, ringed in both grids, and steps on by the arrows', async () => {
    const viewer = await viewerOf(deskShowing([STOCK], [STOCK_EDITED]))
    const ringedTexts = (): string[] =>
      [...viewer.root.querySelectorAll('td.cell-current')].map((cell) => cell.textContent.trim())
    expect(viewer.find('.change-place').textContent).toBe('Change 1 of 3')
    expect(ringedTexts()).toEqual(['2', '5'])
    viewer.find('button[aria-label="Next change (F7)"]').click()
    await viewer.settle()
    expect(viewer.find('.change-place').textContent).toBe('Change 2 of 3')
    expect(ringedTexts()).toEqual(['y', 'q'])
    viewer.find('button[aria-label="Next change (F7)"]').click()
    await viewer.settle()
    expect(ringedTexts()).toEqual([])
    expect(viewer.findAll('tr.current')).toHaveLength(2)
    viewer.find('button[aria-label="Next change (F7)"]').click()
    await viewer.settle()
    expect(viewer.find('.change-place').textContent).toBe('Change 1 of 3')
  })

  it('steps when a command asks, scrolling to the row and then to the cell', async () => {
    const desk = deskShowing([tallSheet(0)], [tallSheet(1)])
    const viewer = await viewerOf(desk)
    Object.defineProperty(viewer.find('.grids'), 'clientHeight', { value: 360 })
    desk.asked.value = { delta: -1 }
    await viewer.settle()
    expect(viewer.find('.change-place').textContent).toBe('Change 2 of 2')
    expect(viewer.find('.grids').scrollTop).toBeGreaterThan(400 * 36)
    const rightCell = [...viewer.root.querySelectorAll('td.cell-current')].at(-1)
    expect(rightCell?.textContent.trim()).toBe('451')
    expect(shownCells.mock.contexts).toEqual([rightCell])
    expect(shownCells).toHaveBeenCalledWith({ block: 'nearest', inline: 'nearest' })
  })

  it('starts from the first change of another sheet', async () => {
    const viewer = await viewerOf(deskShowing([STOCK, PRICE], [STOCK_EDITED, PRICE_DRIFTED]))
    viewer.find('button[aria-label="Next change (F7)"]').click()
    await viewer.settle()
    viewer.findAll('.sheet-tabs .tab')[1]?.click()
    await viewer.settle()
    expect(viewer.find('.change-place').textContent).toBe('Change 1 of 1')
  })

  it('shows no arrows when nothing differs', async () => {
    const { root } = await viewerOf(deskShowing([NOTES], [NOTES]))
    expect(root.querySelector('.change-steps')).toBeNull()
  })
})
