import { describe, expect, it } from 'vitest'
import { delimitedComparable } from '../../../../src/Modules/Spreadsheet/Renderer/delimitedComparable'
import { diffWorkbooks } from '../../../../src/Modules/Spreadsheet/Renderer/diffWorkbooks'
import { isDelimitedFile } from '../../../../src/Modules/Spreadsheet/Renderer/isDelimitedFile'
import { isSameWorkbook } from '../../../../src/Modules/Spreadsheet/Renderer/isSameWorkbook'
import { isWorkbookFile } from '../../../../src/Modules/Spreadsheet/Renderer/isWorkbookFile'
import { workbookComparable } from '../../../../src/Modules/Spreadsheet/Renderer/workbookComparable'

const book = (cell: number): { kind: string; sheets: { name: string; rows: number[][] }[] } => ({
  kind: 'spreadsheet',
  sheets: [{ name: 'S', rows: [[cell]] }]
})

describe('a parsed workbook', () => {
  it('is claimed only when main marked it a spreadsheet', () => {
    expect(isWorkbookFile(book(1))).toBe(true)
    expect(isWorkbookFile({ kind: 'text' })).toBe(false)
    expect(isWorkbookFile(null)).toBe(false)
  })

  it('hands its sheets over as they are', () => {
    const file = book(1)
    expect(workbookComparable(file).sheets).toBe(file.sheets)
    expect(workbookComparable({ kind: 'spreadsheet' })).toEqual({ kind: 'spreadsheet', sheets: [] })
  })

  it('is the same as another when the grids match', () => {
    expect(isSameWorkbook(book(1), book(1))).toBe(true)
    expect(isSameWorkbook(book(1), book(2))).toBe(false)
    expect(isSameWorkbook(book(1), null)).toBe(false)
    expect(isSameWorkbook(null, undefined)).toBe(true)
  })
})

describe('delimited text', () => {
  it('is claimed once a delimiter is decided and the side holds text', () => {
    expect(isDelimitedFile({ content: '' }, ',')).toBe(true)
    expect(isDelimitedFile({ content: 'a,b' }, null)).toBe(false)
    expect(isDelimitedFile({ content: 'a,b' }, '')).toBe(false)
    expect(isDelimitedFile({}, ',')).toBe(false)
    expect(isDelimitedFile(null, ',')).toBe(false)
  })

  it('becomes one sheet named Data, in the file format’s names', () => {
    expect(delimitedComparable({ content: 'id;qty\n1;7' }, ';')).toEqual({
      kind: 'spreadsheet',
      sheets: [
        {
          name: 'Data',
          rows: [
            ['id', 'qty'],
            [1, 7]
          ],
          cells: [],
          hiddenRows: [],
          truncated: false
        }
      ]
    })
    expect(delimitedComparable({}, ',').sheets[0]?.rows).toEqual([])
  })
})

describe('diffWorkbooks', () => {
  const left = [
    {
      name: 'S',
      rows: [
        ['Key', 'N'],
        ['A', 1],
        ['B', 2]
      ],
      hidden: true
    }
  ]
  const right = [
    {
      name: 'S',
      rows: [
        ['Key', 'N'],
        ['B', 2],
        ['A', 1.004]
      ]
    }
  ]

  it('diffs sheets given in the file format’s names', () => {
    expect(diffWorkbooks(left, right)[0]).toMatchObject({ name: 'S', isHidden: true })
    expect(diffWorkbooks()).toEqual([])
  })

  it('passes the tolerance on, and key columns only when they are a Map', () => {
    const keyColumns = new Map([['S', [0]]])
    expect(diffWorkbooks(left, right, { keyColumns })[0]?.changes).toBe(1)
    expect(diffWorkbooks(left, right, { keyColumns, tolerance: { abs: 0.01 } })[0]?.changes).toBe(0)
    const auto = diffWorkbooks(left, right)[0]?.changes
    expect(auto).toBeGreaterThan(1)
    expect(diffWorkbooks(left, right, { keyColumns: { S: [0] } })[0]?.changes).toBe(auto)
    expect(diffWorkbooks(left, right, { keyColumns: null })[0]?.changes).toBe(auto)
  })
})
