import { describe, expect, it } from 'vitest'
import { CellDisplayFormatter } from '../../../../../src/Modules/Spreadsheet/Domain/NumberFormat/CellDisplayFormatter'
import { CellMetaFactory } from '../../../../../src/Modules/Spreadsheet/Domain/Xlsx/CellMetaFactory'
import { cellValueOf } from '../../../../../src/Modules/Spreadsheet/Domain/Xlsx/cellValueOf'
import type { PendingCell } from '../../../../../src/Modules/Spreadsheet/Domain/Xlsx/PendingCell'

const pending = (overrides: Partial<PendingCell> = {}): PendingCell => ({
  type: '',
  column: 0,
  style: Number.NaN,
  raw: '',
  inlineText: '',
  formula: '',
  sharedGroup: null,
  isMaster: false,
  ...overrides
})

const factoryWith = (formatCodes: readonly string[] = []): CellMetaFactory =>
  new CellMetaFactory(formatCodes, new CellDisplayFormatter(false))

describe('CellMetaFactory', () => {
  it('answers null for a plain cell', () => {
    expect(factoryWith().metaFor(pending(), 1, 0)).toBeNull()
    expect(factoryWith(['#,##0']).metaFor(pending({ style: 0 }), 1, 0)).toBeNull()
  })

  it('carries a formula with its R1C1 form, both capped', () => {
    const factory = factoryWith()
    expect(factory.metaFor(pending({ formula: 'B1+50', column: 1 }), 150, 1)).toEqual({
      formula: 'B1+50',
      normalForm: 'R[-1]C+50'
    })
    const long = Array.from({ length: 300 }, () => 'A1').join('+')
    const meta = factory.metaFor(pending({ formula: long, column: 25 }), 1, 98)
    expect(meta?.formula).toBe(long.slice(0, 400))
    expect(meta?.normalForm).toHaveLength(400)
  })

  it('gives a shared formula’s follower the master’s formula, shifted', () => {
    const factory = factoryWith()
    const master = pending({ formula: 'A1*2', column: 1, sharedGroup: '0', isMaster: true })
    factory.metaFor(master, 2, 0)
    expect(factory.metaFor(pending({ column: 1, sharedGroup: '0' }), 6, 1)).toEqual({
      formula: 'A2*2',
      normalForm: 'RC[-1]*2'
    })
    expect(factory.metaFor(pending({ column: 2, sharedGroup: '1' }), 6, 1)).toBeNull()
    expect(factory.metaFor(pending({ column: 2 }), 6, 1)).toBeNull()
  })

  it('takes a formula as a master only when it is shared and declares its range', () => {
    const factory = factoryWith()
    factory.metaFor(pending({ formula: 'A1', sharedGroup: '0' }), 1, 0)
    factory.metaFor(pending({ formula: 'B1', isMaster: true }), 1, 0)
    expect(factory.metaFor(pending({ sharedGroup: '0' }), 1, 1)).toBeNull()
  })

  it('marks an error, and shows what the number format asks for', () => {
    const factory = factoryWith(['mm-dd-yy', '0%'])
    expect(factory.metaFor(pending({ type: 'e' }), '#REF!', 0)).toEqual({ isError: true })
    expect(factory.metaFor(pending({ style: 0 }), 45_870, 0)).toEqual({
      display: '2025-08-01',
      isTemporal: true
    })
    expect(factory.metaFor(pending({ style: 1 }), 0.125, 0)).toEqual({ display: '13%' })
    expect(factory.metaFor(pending({ style: 2 }), 0.125, 0)).toBeNull()
    expect(factory.metaFor(pending({ style: -1 }), 0.125, 0)).toBeNull()
    expect(factory.metaFor(pending({ style: 0 }), 'soon', 0)).toBeNull()
  })
})

describe('cellValueOf', () => {
  it('reads each cell type, and bounds a shared-string index', () => {
    const strings = ['a', 'b']
    expect(cellValueOf(pending({ type: 's', raw: '1' }), strings)).toBe('b')
    expect(cellValueOf(pending({ type: 's', raw: '9' }), strings)).toBe('')
    expect(cellValueOf(pending({ type: 's', raw: '-1' }), strings)).toBe('')
    expect(cellValueOf(pending({ type: 's', raw: 'x' }), strings)).toBe('')
    expect(cellValueOf(pending({ type: 'b', raw: '1' }), [])).toBe(true)
    expect(cellValueOf(pending({ type: 'b', raw: '0' }), [])).toBe(false)
    expect(cellValueOf(pending({ type: 'inlineStr', inlineText: 'hi', raw: '5' }), [])).toBe('hi')
    expect(cellValueOf(pending({ type: 'str', raw: '5' }), [])).toBe('5')
    expect(cellValueOf(pending({ type: 'e', raw: '#N/A' }), [])).toBe('#N/A')
    expect(cellValueOf(pending({ raw: '3.5' }), [])).toBe(3.5)
    expect(cellValueOf(pending({ raw: 'abc' }), [])).toBe('abc')
    expect(cellValueOf(pending({ raw: 'Infinity' }), [])).toBe('Infinity')
    expect(cellValueOf(pending(), [])).toBe('')
  })
})
