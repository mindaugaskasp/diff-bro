import { describe, expect, it } from 'vitest'
import { builtin, extrasUnderFormat, numberCell, row, sheetWith } from './readSheets'
import { stylesXml } from './xlsxParts'

const shown = (cells: unknown): unknown =>
  Array.isArray(cells) && Array.isArray(cells[0]) ? Reflect.get(Object(cells[0][2]), 'd') : null

const DATE_1904 = '<workbookPr date1904="1"/>'

const cellsUnder = (styles: string): unknown =>
  sheetWith(
    row(
      1,
      numberCell('A1', '0.125', ' s="0"') +
        numberCell('B1', '0.125', ' s="1"') +
        numberCell('C1', '0.125', ' s="2"')
    ),
    { 'xl/styles.xml': styles }
  )['cells']

describe('a date format', () => {
  it('shows the serial as a date, and marks the cell temporal', () => {
    const sheet = sheetWith(row(1, numberCell('A1', '45870', ' s="1"')), {
      'xl/styles.xml': stylesXml({ custom: [], formatIds: [0, 14] })
    })
    expect(sheet.rows).toEqual([[45870]])
    expect(sheet['cells']).toEqual([[0, 0, { d: '2025-08-01', dt: true }]])
  })

  it.each([
    ['1', '1900-01-01'],
    ['59', '1900-02-28'],
    ['60', '1900-03-01'],
    ['61', '1900-03-01'],
    ['25569', '1970-01-01'],
    ['45870', '2025-08-01'],
    ['0', '1899-12-31'],
    ['2958465', '9999-12-31']
  ])('reads serial %s as %s', (serial, date) => {
    expect(shown(extrasUnderFormat(serial, 'yyyy-mm-dd'))).toBe(date)
  })

  it('counts from 1904 when the workbook says so, in either spelling', () => {
    expect(shown(extrasUnderFormat('0', 'yyyy-mm-dd', DATE_1904))).toBe('1904-01-01')
    expect(shown(extrasUnderFormat('24107', 'yyyy-mm-dd', DATE_1904))).toBe('1970-01-01')
    expect(shown(extrasUnderFormat('24107', 'yyyy-mm-dd', '<workbookPr date1904="true"/>'))).toBe(
      '1970-01-01'
    )
    expect(shown(extrasUnderFormat('59', 'yyyy-mm-dd', DATE_1904))).toBe('1904-02-29')
    expect(shown(extrasUnderFormat('25569', 'yyyy-mm-dd', '<workbookPr date1904="0"/>'))).toBe(
      '1970-01-01'
    )
    expect(shown(extrasUnderFormat('25569', 'yyyy-mm-dd', '<workbookPr/>'))).toBe('1970-01-01')
  })

  it('declines a serial outside the range a date can have', () => {
    expect(extrasUnderFormat('-1', 'yyyy-mm-dd')).toEqual([])
    expect(extrasUnderFormat('2958466', 'yyyy-mm-dd')).toEqual([])
  })

  it('declines a cell that holds text, whatever its format', () => {
    const sheet = sheetWith(row(1, numberCell('A1', 'soon', ' s="0" t="str"')), {
      'xl/styles.xml': stylesXml({ custom: [], formatIds: [14] })
    })
    expect(sheet['cells']).toEqual([])
  })
})

describe('a time or datetime format', () => {
  it('shows the fraction of a day as a time', () => {
    expect(extrasUnderFormat('0.5', 'h:mm:ss')).toEqual([[0, 0, { d: '12:00:00', dt: true }]])
    expect(shown(extrasUnderFormat('0.750011574', 'h:mm:ss'))).toBe('18:00:01')
    expect(shown(extrasUnderFormat('0.04', 'ss'))).toBe('00:57:36')
  })

  it('shows both when the format asks for both', () => {
    expect(extrasUnderFormat('45870.75', 'm/d/yy h:mm')).toEqual([
      [0, 0, { d: '2025-08-01 18:00:00', dt: true }]
    ])
    expect(shown(extrasUnderFormat('45870.5', 'yyyy\\-mm\\-dd\\ hh:mm'))).toBe(
      '2025-08-01 12:00:00'
    )
  })

  it('reads an elapsed-time block as a time', () => {
    expect(shown(extrasUnderFormat('0.5', '[h]:mm'))).toBe('12:00:00')
    expect(shown(extrasUnderFormat('0.5', '[mm]:00'))).toBe('12:00:00')
    expect(shown(extrasUnderFormat('0.5', '[SS]'))).toBe('12:00:00')
  })
})

describe('a percent format', () => {
  it('shows the decimals its code asks for, and stays an amount', () => {
    expect(extrasUnderFormat('0.125', '0%')).toEqual([[0, 0, { d: '13%' }]])
    expect(shown(extrasUnderFormat('0.125', '0.00%'))).toBe('12.50%')
    expect(shown(extrasUnderFormat('-0.5', '0.0%'))).toBe('-50.0%')
    expect(shown(extrasUnderFormat('2958470', '0%'))).toBe('295847000%')
  })

  it('reads the decimals from the first section only', () => {
    expect(shown(extrasUnderFormat('0.125', '0%;[Red]-0.000%'))).toBe('13%')
    expect(shown(extrasUnderFormat('0.125', '0.0%;0.000%'))).toBe('12.5%')
  })

  it('does not count a quoted or bracketed decimal point', () => {
    expect(shown(extrasUnderFormat('0.125', '&quot;v.00&quot;0%'))).toBe('13%')
    expect(shown(extrasUnderFormat('0.125', '[$.00]0%'))).toBe('13%')
  })
})

describe('a format with nothing better to show', () => {
  it.each([
    ['#,##0.00'],
    ['General'],
    ['0.0 &quot;days&quot;'],
    ['[$€-2]#,##0.00'],
    ['#,##0;[Red]-#,##0'],
    ['0\\d\\y\\h\\s'],
    ['0;yyyy'],
    ['0;0%'],
    ['[Red]0'],
    ['[hx]0']
  ])('leaves %s alone', (code) => {
    expect(extrasUnderFormat('45870', code)).toEqual([])
  })

  it('leaves a cell with no style, or one that names no format, alone', () => {
    const styles = { 'xl/styles.xml': stylesXml({ custom: [], formatIds: [14] }) }
    const cells = (attributes: string): unknown =>
      sheetWith(row(1, numberCell('A1', '45870', attributes)), styles)['cells']
    expect(cells('')).toEqual([])
    expect(cells(' s="1"')).toEqual([])
    expect(cells(' s="-1"')).toEqual([])
    expect(cells(' s="x"')).toEqual([])
    expect(shown(cells(' s="0"'))).toBe('2025-08-01')
  })

  it('needs a styles part to show anything', () => {
    expect(sheetWith(row(1, numberCell('A1', '45870', ' s="0"')))['cells']).toEqual([])
  })
})

describe('the formats every reader knows by id', () => {
  it.each([
    [9, '13%'],
    [10, '12.50%'],
    [14, '1900-01-01'],
    [15, '1900-01-01'],
    [16, '1900-01-01'],
    [17, '1900-01-01'],
    [18, '03:00:00'],
    [19, '03:00:00'],
    [20, '03:00:00'],
    [21, '03:00:00'],
    [22, '1900-01-01 03:00:00'],
    [45, '03:00:00'],
    [46, '03:00:00'],
    [47, '03:00:00']
  ])('shows id %i', (formatId, text) => {
    const serial = formatId === 9 || formatId === 10 ? '0.125' : '1.125'
    expect(shown(builtin(serial, formatId))).toBe(text)
  })

  it.each([[0], [1], [2], [11], [13], [23], [44], [48], [163], [999]])(
    'shows nothing for id %i',
    (formatId) => {
      expect(builtin('1.125', formatId)).toEqual([])
    }
  )
})

describe('the styles part', () => {
  it('reads a custom format only from numFmts, and a cell format only from cellXfs', () => {
    const styles =
      '<styleSheet><numFmt numFmtId="170" formatCode="0.0%"/>' +
      '<numFmts><numFmt numFmtId="171" formatCode="0.00%"/></numFmts>' +
      '<cellStyleXfs><xf numFmtId="9"/><xf numFmtId="9"/></cellStyleXfs>' +
      '<cellXfs><xf numFmtId="170"/><xf numFmtId="171"/></cellXfs>' +
      '<xf numFmtId="9"/></styleSheet>'
    expect(cellsUnder(styles)).toEqual([[0, 1, { d: '12.50%' }]])
  })

  it('counts cell formats, not what they contain', () => {
    const styles =
      '<styleSheet><cellXfs><xf numFmtId="0"><alignment wrapText="1"/><protection/></xf>' +
      '<xf numFmtId="9"><alignment/></xf><xf numFmtId="10"/></cellXfs></styleSheet>'
    expect(cellsUnder(styles)).toEqual([
      [0, 1, { d: '13%' }],
      [0, 2, { d: '12.50%' }]
    ])
  })

  it('reads a cell format with no usable id as General', () => {
    const styles = '<styleSheet><cellXfs><xf/><xf numFmtId="x"/></cellXfs></styleSheet>'
    expect(cellsUnder(styles)).toEqual([])
  })

  it('ignores a custom format with no usable id, and reads one with no code as empty', () => {
    const styles =
      '<styleSheet><numFmts><numFmt formatCode="0%"/><numFmt numFmtId="x" formatCode="0%"/>' +
      '<numFmt numFmtId="9"/></numFmts>' +
      '<cellXfs><xf numFmtId="9"/><xf numFmtId="10"/></cellXfs></styleSheet>'
    expect(cellsUnder(styles)).toEqual([[0, 1, { d: '12.50%' }]])
  })

  it('lets a custom format stand in for a built-in id', () => {
    const styles =
      '<styleSheet><numFmts><numFmt numFmtId="14" formatCode="0.0%"/></numFmts>' +
      '<cellXfs><xf numFmtId="14"/></cellXfs></styleSheet>'
    expect(cellsUnder(styles)).toEqual([[0, 0, { d: '12.5%' }]])
  })
})
