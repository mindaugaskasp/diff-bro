import { describe, expect, it } from 'vitest'
import type { SheetDiff } from '../../../../../src/Modules/Spreadsheet/Domain/SheetDiff/SheetDiff'
import SpreadsheetGrid from '../../../../../src/Modules/Spreadsheet/Renderer/Components/SpreadsheetGrid.vue'
import { mountComponent } from '../../../../Shared/Ui/mountComponent'
import { sheetDiffOf } from './sheetDiffs'

const SHEET = sheetDiffOf(
  [
    {
      name: 'Stock',
      rows: [
        ['id', 'qty', 'old'],
        ['a', 1, 'x'],
        ['b', 2, 'y'],
        ['c', '#N/A', 'z']
      ],
      cells: [
        [1, 1, { f: 'B1*1', n: 'R[-1]C*1' }],
        [3, 1, { e: true }]
      ],
      hiddenRows: [2]
    }
  ],
  [
    {
      name: 'Stock',
      rows: [
        ['id', 'qty', 'new'],
        ['a', 1, 'p'],
        ['b', 5, 'q'],
        ['d', 9, 'r']
      ],
      cells: [[1, 1, { f: 'B1*2', n: 'R[-1]C*2' }]]
    }
  ]
)

type GridProps = Parameters<typeof mountComponent<typeof SpreadsheetGrid>>[1]

function gridOf(
  sheet: SheetDiff,
  side: 'left' | 'right',
  more: Partial<GridProps> = {}
): GridProps {
  const isLeft = side === 'left'
  return {
    rows: sheet.rows,
    side,
    columns: sheet.columns,
    meta: isLeft ? sheet.leftMeta : sheet.rightMeta,
    hiddenRows: isLeft ? sheet.leftHidden : sheet.rightHidden,
    ...more
  }
}

const textsOf = (cells: Iterable<Element>): string[] =>
  [...cells].map((cell) => cell.textContent.trim())

const bodyRows = (root: HTMLElement): HTMLTableRowElement[] => [
  ...root.querySelectorAll<HTMLTableRowElement>('tbody tr:not(.pad)')
]

function shownGrid(root: HTMLElement): string[][] {
  return bodyRows(root).map((row) => textsOf(row.children))
}

const classesOf = (root: HTMLElement): string[] =>
  [...root.querySelectorAll('thead th:not(.rownum)')].map((head) => head.className)

const rowClasses = (side: 'left' | 'right'): string[] =>
  bodyRows(mountComponent(SpreadsheetGrid, gridOf(SHEET, side)).root).map((row) => row.className)

describe('SpreadsheetGrid', () => {
  it('heads each column by its letter on its own side, and a ghost where the side lacks it', () => {
    const left = mountComponent(SpreadsheetGrid, gridOf(SHEET, 'left')).root
    const right = mountComponent(SpreadsheetGrid, gridOf(SHEET, 'right')).root
    expect(textsOf(left.querySelectorAll('thead th'))).toEqual(['', 'A', 'B', 'C', '·'])
    expect(textsOf(right.querySelectorAll('thead th'))).toEqual(['', 'A', 'B', '·', 'C'])
    expect(classesOf(left)).toEqual(['', '', 'col-removed', 'ghost-col'])
    expect(classesOf(right)).toEqual(['', '', 'ghost-col', 'col-added'])
    expect(left.querySelectorAll('thead th')[1]?.getAttribute('data-tip')).toBe('id')
  })

  it('draws each side’s rows by their own numbers, and a ghost where the side has none', () => {
    const left = mountComponent(SpreadsheetGrid, gridOf(SHEET, 'left')).root
    expect(shownGrid(left)).toEqual([
      ['1', 'id', 'qty', 'old', ''],
      ['2', 'a', '1', 'x', ''],
      ['3', 'b', '2', 'y', ''],
      ['4', 'c', '#N/A', 'z', ''],
      ['·', '', '', '', '']
    ])
    const right = mountComponent(SpreadsheetGrid, gridOf(SHEET, 'right')).root
    expect(shownGrid(right)).toEqual([
      ['1', 'id', 'qty', '', 'new'],
      ['2', 'a', '1', '', 'p'],
      ['3', 'b', '5', '', 'q'],
      ['·', '', '', '', ''],
      ['4', 'd', '9', '', 'r']
    ])
  })

  it('marks a changed row on both sides, and an added or removed one only on its own', () => {
    expect(rowClasses('left')).toEqual(['', 'changed', 'changed row-hidden', 'removed', 'ghost'])
    expect(rowClasses('right')).toEqual(['', 'changed', 'changed', 'ghost', 'added'])
  })

  it('tips a row hidden in its file', () => {
    const { root } = mountComponent(SpreadsheetGrid, gridOf(SHEET, 'left'))
    const tips = bodyRows(root).map((row) => row.querySelector('.rownum')?.getAttribute('data-tip'))
    expect(tips).toEqual([null, null, 'Hidden in the source file', null, null])
  })

  it('marks numbers, changed values, changed formulas and errors in their cells', () => {
    const { root } = mountComponent(SpreadsheetGrid, gridOf(SHEET, 'left'))
    const qty = bodyRows(root).map((row) => row.querySelectorAll('td')[1]?.className)
    expect(qty).toEqual(['', 'num cell-fchg has-f', 'num cell-chg', 'err', ''])
    const removed = bodyRows(root).map((row) => row.querySelectorAll('td')[2]?.className)
    expect(removed).toEqual([
      'col-removed',
      'col-removed',
      'col-removed',
      'col-removed',
      'col-removed'
    ])
  })

  it('shows a formula in place of its result when asked', () => {
    const { root } = mountComponent(
      SpreadsheetGrid,
      gridOf(SHEET, 'right', { isShowingFormulas: true })
    )
    expect(shownGrid(root)[1]).toEqual(['2', 'a', '=B1*2', '', 'p'])
  })

  it('pads above and below the rows in view, and only where asked', () => {
    const padded = mountComponent(
      SpreadsheetGrid,
      gridOf(SHEET, 'left', { padTop: 40, padBottom: 12 })
    )
    const heights = [...padded.root.querySelectorAll<HTMLElement>('tr.pad')].map(
      (pad) => pad.style.height
    )
    expect(heights).toEqual(['40px', '12px'])
    const bare = mountComponent(SpreadsheetGrid, gridOf(SHEET, 'left'))
    expect(bare.root.querySelectorAll('tr.pad')).toHaveLength(0)
  })

  it('marks the hovered row, and says which row the pointer entered', async () => {
    const mounted = mountComponent(SpreadsheetGrid, gridOf(SHEET, 'left', { hoveredRow: 1 }))
    const hoveredFlags = (): boolean[] =>
      bodyRows(mounted.root).map((row) => row.classList.contains('hover'))
    expect(hoveredFlags()).toEqual([false, true, false, false, false])
    bodyRows(mounted.root)[3]?.dispatchEvent(new MouseEvent('mouseenter'))
    bodyRows(mounted.root)[0]?.dispatchEvent(new MouseEvent('mouseenter'))
    expect(mounted.emissions('hover')).toEqual([[3], [0]])
    await mounted.setProps({ hoveredRow: 3 })
    expect(hoveredFlags()).toEqual([false, false, false, true, false])
  })

  it('rings the cell stood on, and no other', () => {
    const { root } = mountComponent(
      SpreadsheetGrid,
      gridOf(SHEET, 'right', { current: { row: 2, column: 1 } })
    )
    const ringed = [...root.querySelectorAll('td.cell-current')]
    expect(textsOf(ringed)).toEqual(['5'])
    expect(root.querySelector('tr.current')).toBeNull()
  })

  it('rings the whole row where a row came or went', () => {
    const { root } = mountComponent(
      SpreadsheetGrid,
      gridOf(SHEET, 'right', { current: { row: 4, column: null } })
    )
    expect(bodyRows(root).map((row) => row.classList.contains('current'))).toEqual([
      false,
      false,
      false,
      false,
      true
    ])
    expect(root.querySelector('td.cell-current')).toBeNull()
  })
})
