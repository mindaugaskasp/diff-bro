import { describe, expect, it } from 'vitest'
import { sheetOf } from '../../../../src/Modules/Spreadsheet/Contract/sheetOf'
import { toWireSheet } from '../../../../src/Modules/Spreadsheet/Contract/toWireSheet'
import { WireSheetSchema } from '../../../../src/Modules/Spreadsheet/Contract/WireSheetSchema'
import type { Sheet } from '../../../../src/Modules/Spreadsheet/Domain/Sheet/Sheet'
import { parseXlsx } from '../../../../src/Modules/Spreadsheet/index'
import { delimitedComparable } from '../../../../src/Modules/Spreadsheet/Renderer/delimitedComparable'
import { sampleXlsx } from '../../../Characterisation/Spreadsheet/xlsxParts'

const SHEET: Sheet = {
  name: 'S',
  isHidden: true,
  rows: [[1, 'a', true, null]],
  hiddenRows: [0],
  cells: [
    [0, 0, { formula: 'B1', normalForm: 'RC[1]', display: '100%' }],
    [0, 1, { isError: true }],
    [0, 2, { display: '2025-08-01', isTemporal: true }]
  ]
}

const WIRE = {
  name: 'S',
  hidden: true,
  rows: [[1, 'a', true, null]],
  hiddenRows: [0],
  cells: [
    [0, 0, { f: 'B1', n: 'RC[1]', d: '100%' }],
    [0, 1, { e: true }],
    [0, 2, { d: '2025-08-01', dt: true }]
  ]
}

describe('toWireSheet and sheetOf', () => {
  it('write a sheet in the file format’s names, and read it back', () => {
    expect(toWireSheet(SHEET)).toEqual(WIRE)
    expect(sheetOf(toWireSheet(SHEET))).toEqual(SHEET)
  })

  it('write exactly the fields a sheet carries', () => {
    expect(Object.keys(toWireSheet(SHEET)).toSorted()).toEqual([
      'cells',
      'hidden',
      'hiddenRows',
      'name',
      'rows'
    ])
    expect(Object.keys(toWireSheet(SHEET).cells?.[1]?.[2] ?? {})).toEqual(['e'])
  })

  it('read a sheet that carries nothing but its name', () => {
    expect(sheetOf({ name: 'Old' })).toEqual({
      name: 'Old',
      isHidden: false,
      rows: [],
      cells: [],
      hiddenRows: []
    })
  })

  it('read a formula with no R1C1 form, and ignore an empty one', () => {
    const wire = { name: 'S', cells: [[0, 0, { f: 'A2' }] as const, [0, 1, { f: '' }] as const] }
    expect(sheetOf(WireSheetSchema.parse(wire)).cells).toEqual([
      [0, 0, { formula: 'A2' }],
      [0, 1, {}]
    ])
  })
})

describe('WireSheetSchema', () => {
  it('accepts what the reader and the delimited parser produce', () => {
    const [fromXlsx] = parseXlsx(sampleXlsx()).sheets
    const [fromCsv] = delimitedComparable({ content: 'a,b\n1,2' }, ',').sheets
    expect(WireSheetSchema.parse(fromXlsx)).toEqual(fromXlsx)
    expect(WireSheetSchema.parse(fromCsv)).toEqual(fromCsv)
    expect(WireSheetSchema.parse(WIRE)).toEqual(WIRE)
  })

  it('refuses a sheet with no name, a cell that is an object, or an over-long formula', () => {
    expect(WireSheetSchema.safeParse({ rows: [] }).success).toBe(false)
    expect(WireSheetSchema.safeParse({ name: 'S', rows: [[{}]] }).success).toBe(false)
    const long = { name: 'S', cells: [[0, 0, { f: 'x'.repeat(401) }]] }
    expect(WireSheetSchema.safeParse(long).success).toBe(false)
    expect(WireSheetSchema.safeParse({ name: 'S', cells: [[0, 0, { e: false }]] }).success).toBe(
      false
    )
  })
})
