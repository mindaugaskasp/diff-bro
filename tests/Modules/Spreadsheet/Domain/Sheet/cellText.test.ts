import { describe, expect, it } from 'vitest'
import { cellText } from '../../../../../src/Modules/Spreadsheet/Domain/Sheet/cellText'
import { comparableRow } from '../../../../../src/Modules/Spreadsheet/Domain/Tolerance/comparableRow'
import { metaAt } from '../../../../../src/Modules/Spreadsheet/Domain/Sheet/metaAt'
import { metaIndexOf } from '../../../../../src/Modules/Spreadsheet/Domain/Sheet/metaIndexOf'
import { rejectDoctype } from '../../../../../src/Modules/Spreadsheet/Domain/Xlsx/rejectDoctype'
import type { Sheet } from '../../../../../src/Modules/Spreadsheet/Domain/Sheet/Sheet'

const SHEET: Sheet = {
  name: 'S',
  isHidden: false,
  hiddenRows: [],
  rows: [
    [1, 2, 3],
    ['a', 45_870, '#REF!']
  ],
  cells: [
    [0, 2, { formula: 'A1+B1', normalForm: 'RC[-2]+RC[-1]' }],
    [1, 1, { display: '2025-08-01', isTemporal: true }],
    [1, 2, { isError: true }]
  ]
}
const PLAIN: Sheet = { ...SHEET, cells: [] }

describe('metaIndexOf and metaAt', () => {
  it('find a cell’s extras by coordinate, and null everywhere else', () => {
    const index = metaIndexOf(SHEET)
    expect(metaAt(index, 0, 2)).toEqual({ formula: 'A1+B1', normalForm: 'RC[-2]+RC[-1]' })
    expect(metaAt(index, 2, 0)).toBeNull()
    expect(metaAt(index, null, 2)).toBeNull()
    expect(metaAt(index, undefined, 2)).toBeNull()
    expect(metaAt(index, 0, null)).toBeNull()
  })

  it('share one empty index between the sheets that carry no extras', () => {
    expect(metaIndexOf(PLAIN).size).toBe(0)
    expect(metaIndexOf(PLAIN)).toBe(metaIndexOf(null))
  })

  it('keep a far row apart from a near column', () => {
    const far: Sheet = {
      ...PLAIN,
      cells: [
        [0, 1, { display: 'near' }],
        [16_384, 0, { display: 'far' }]
      ]
    }
    const index = metaIndexOf(far)
    expect(metaAt(index, 0, 1)?.display).toBe('near')
    expect(metaAt(index, 16_384, 0)?.display).toBe('far')
    expect(metaAt(index, 1, 0)).toBeNull()
  })
})

describe('cellText', () => {
  it('shows the format’s text over the value, and the formula only on request', () => {
    expect(cellText(45_870, { display: '2025-08-01' }, false)).toBe('2025-08-01')
    expect(cellText(3, { formula: 'A1+B1' }, true)).toBe('=A1+B1')
    expect(cellText(3, { formula: 'A1+B1' }, false)).toBe('3')
    expect(cellText(3, null, true)).toBe('3')
    expect(cellText(3, { display: 'three' }, true)).toBe('three')
  })

  it('shows blanks and booleans the way a spreadsheet does', () => {
    expect([null, undefined, true, false, 0].map((cell) => cellText(cell, null, false))).toEqual([
      '',
      '',
      'TRUE',
      'FALSE',
      '0'
    ])
  })
})

describe('comparableRow', () => {
  it('hands back the raw row when nothing is tagged', () => {
    const [row = []] = PLAIN.rows
    expect(comparableRow(row, 0, metaIndexOf(PLAIN))).toBe(row)
  })

  it('tags the cells that carry more than their value', () => {
    const index = metaIndexOf(SHEET)
    expect(SHEET.rows.map((row, rowAt) => comparableRow(row, rowAt, index))).toEqual([
      [1, 2, { shown: 3, behind: '=RC[-2]+RC[-1]', isExact: false }],
      [
        'a',
        { shown: 45_870, behind: '', isExact: true },
        { shown: '#REF!', behind: '#', isExact: false }
      ]
    ])
  })
})

describe('rejectDoctype', () => {
  it('refuses a DOCTYPE in any letter case, and nothing else', () => {
    expect(() => {
      rejectDoctype('<?xml version="1.0"?><!DocType x><a/>')
    }).toThrow('XML DOCTYPE declarations are not allowed in .xlsx')
    expect(() => {
      rejectDoctype('<a>doctype</a>')
    }).not.toThrow()
  })
})
