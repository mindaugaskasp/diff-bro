import { describe, expect, it } from 'vitest'
import { CellDisplayFormatter } from '../../../../../src/Modules/Spreadsheet/Domain/NumberFormat/CellDisplayFormatter'
import { CellMetaFactory } from '../../../../../src/Modules/Spreadsheet/Domain/Xlsx/CellMetaFactory'
import { READER_DEFAULTS } from '../../../../../src/Modules/Spreadsheet/Domain/Xlsx/readerDefaults'
import { SheetParser } from '../../../../../src/Modules/Spreadsheet/Domain/Xlsx/SheetParser'
import { XlsxError } from '../../../../../src/Modules/Spreadsheet/Domain/Xlsx/XlsxError'
import { chunk, close, open, sendText } from './xmlEvents'
import type { ReaderLimits } from '../../../../../src/Modules/Spreadsheet/Domain/Xlsx/ReaderLimits'

function parserWith(limits: Partial<ReaderLimits> = {}): SheetParser {
  const metaFactory = new CellMetaFactory([], new CellDisplayFormatter(false))
  return new SheetParser({ ...READER_DEFAULTS, ...limits }, ['Region', 'North'], metaFactory)
}

function cell(parser: SheetParser, attributes: Record<string, string>, raw: string): void {
  open(parser, 'c', attributes)
  sendText(parser, 'v', raw)
  close(parser, 'c')
}

describe('SheetParser', () => {
  it('builds a dense grid, with a gap as null', () => {
    const parser = parserWith()
    open(parser, 'row', { r: '1' })
    cell(parser, { r: 'A1', t: 's' }, '1')
    cell(parser, { r: 'C1' }, '100')
    close(parser, 'row')
    open(parser, 'row', { r: '2' })
    close(parser, 'row')
    expect(parser.grid()).toEqual({ rows: [['North', null, 100], []], cells: [], hiddenRows: [] })
  })

  it('lists hidden rows by position, and drops a cell outside a row or a column', () => {
    const parser = parserWith()
    cell(parser, { r: 'A1' }, '9')
    open(parser, 'row', { r: '4', hidden: '1' })
    cell(parser, { r: '12' }, '9')
    cell(parser, { r: 'A4' }, '4')
    close(parser, 'row')
    cell(parser, { r: 'B4' }, '9')
    expect(parser.grid()).toMatchObject({ rows: [[4]], hiddenRows: [0] })
  })

  it('reads a formula into the cell’s extras, by the row number the row declares', () => {
    const parser = parserWith()
    open(parser, 'row', { r: '5' })
    open(parser, 'c', { r: 'B5' })
    sendText(parser, 'f', 'B4&amp;"x"')
    sendText(parser, 'v', '7')
    close(parser, 'c')
    close(parser, 'row')
    expect(parser.grid().cells).toEqual([[0, 1, { formula: 'B4&"x"', normalForm: 'R[-1]C&"x"' }]])
  })

  it('reads inline text only in an inline string cell, and only inside its t', () => {
    const parser = parserWith()
    open(parser, 'row')
    open(parser, 'c', { r: 'A1', t: 'inlineStr' })
    parser.text(chunk('stray'))
    sendText(parser, 't', 'a &amp; b')
    parser.text(chunk('stray'))
    close(parser, 'c')
    open(parser, 'c', { r: 'B1' })
    sendText(parser, 't', 'ignored')
    sendText(parser, 'v', '7')
    close(parser, 'c')
    close(parser, 'row')
    expect(parser.grid().rows).toEqual([['a & b', 7]])
  })

  it('ignores a value or a formula written outside any cell', () => {
    const parser = parserWith()
    open(parser, 'row')
    sendText(parser, 'v', '9')
    sendText(parser, 'f', 'A1+1')
    cell(parser, { r: 'A1' }, '4')
    close(parser, 'row')
    expect(parser.grid()).toEqual({ rows: [[4]], cells: [], hiddenRows: [] })
  })

  it('keeps a cell’s value after a formula sent outside it', () => {
    const parser = parserWith()
    open(parser, 'row')
    open(parser, 'f', { t: 'shared', si: '0', ref: 'A1:A2' })
    close(parser, 'f')
    cell(parser, { r: 'A1' }, '4')
    close(parser, 'row')
    expect(parser.grid().cells).toEqual([])
  })

  it('stops adding to a formula at its cap', () => {
    const parser = parserWith()
    open(parser, 'row')
    open(parser, 'c', { r: 'A1' })
    open(parser, 'f')
    for (let sent = 0; sent < 5; sent++) parser.text(chunk('1'.repeat(150)))
    close(parser, 'f')
    close(parser, 'c')
    close(parser, 'row')
    expect(parser.grid().cells[0]?.[2].formula).toHaveLength(400)
  })

  it('wants no more once past its cell ceiling, and then refuses the sheet', () => {
    const parser = parserWith({ maxCells: 2 })
    open(parser, 'row')
    cell(parser, { r: 'A1' }, '1')
    cell(parser, { r: 'B1' }, '2')
    expect(parser.hasEnough()).toBe(false)
    expect(parser.grid().rows).toEqual([])
    cell(parser, { r: 'C1' }, '3')
    expect(parser.hasEnough()).toBe(true)
    expect(() => parser.grid()).toThrow(
      new XlsxError('bomb', 'sheet exceeds the maximum cell count')
    )
  })

  it('stops recording extras at their ceiling', () => {
    const parser = parserWith({ maxMetaCells: 1 })
    open(parser, 'row')
    cell(parser, { r: 'A1', t: 'e' }, '#N/A')
    cell(parser, { r: 'B1', t: 'e' }, '#N/A')
    close(parser, 'row')
    expect(parser.grid().cells).toEqual([[0, 0, { isError: true }]])
  })
})
