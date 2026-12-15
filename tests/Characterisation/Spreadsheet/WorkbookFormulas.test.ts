import { describe, expect, it } from 'vitest'
import { formulaCell, formulaExtras, numberCell, row, sheetCells, sheetWith } from './readSheets'
import { firstSheetOf } from './readSheets'
import { sampleXlsx, xlsxWithSheet } from './xlsxParts'

const normalForm = (ref: string, formula: string): unknown =>
  Reflect.get(Object(formulaExtras(ref, formula)), 'n')

const formulaText = (extras: unknown): unknown => Reflect.get(Object(extras), 'f')

const formulaTexts = (cells: readonly (readonly unknown[])[]): unknown[] =>
  cells.map((entry) => formulaText(entry[2]))

const sharedMaster = (ref: string, formula: string, range: string): string =>
  `<c r="${ref}"><f t="shared" si="0" ref="${range}">${formula}</f><v>1</v></c>`

const follower = (ref: string, group = '0'): string =>
  `<c r="${ref}"><f t="shared" si="${group}"/><v>1</v></c>`

describe('a formula cell', () => {
  it('carries the formula text and its R1C1 form, beside the cached value', () => {
    const sheet = firstSheetOf(sampleXlsx())
    expect(sheet['cells']).toEqual([[1, 1, { f: 'B1+50', n: 'R[-1]C+50' }]])
    expect(sheet.rows[1]?.[1]).toBe(150)
  })

  it('decodes entities in the formula text', () => {
    expect(formulaExtras('C1', 'A1&amp;B1&lt;&gt;""')).toEqual({
      f: 'A1&B1<>""',
      n: 'RC[-2]&RC[-1]<>""'
    })
  })

  it('caps a formula at 400 characters, in both forms', () => {
    const long = `A1+${'1+'.repeat(600)}1`
    const normal = String(normalForm('A1', long))
    expect(formulaText(formulaExtras('A1', long))).toBe(long.slice(0, 400))
    expect(normal).toHaveLength(400)
    expect(normal.startsWith('RC+1+1+')).toBe(true)
  })

  it('caps the R1C1 form even where it outgrows the formula', () => {
    const repeated = Array.from({ length: 60 }, () => 'A1').join('+')
    expect(repeated.length).toBeLessThan(400)
    const normal = String(normalForm('Z99', repeated))
    expect(normal).toHaveLength(400)
    expect(normal.startsWith('R[-98]C[-25]+R[-98]C[-25]')).toBe(true)
  })

  it('keeps a formula of exactly 400 characters whole', () => {
    const exact = `${'1+'.repeat(199)}22`
    expect(exact).toHaveLength(400)
    expect(formulaText(formulaExtras('A1', exact))).toBe(exact)
  })

  it('says nothing about a cell with an empty formula element', () => {
    expect(sheetCells(row(1, '<c r="A1"><f></f><v>1</v></c>'))).toEqual([])
  })

  it('marks an error cell, with or without a formula behind it', () => {
    const cells = sheetCells(
      row(1, numberCell('A1', '#REF!', ' t="e"') + '<c r="B1" t="e"><f>1/0</f><v>#DIV/0!</v></c>')
    )
    expect(cells).toEqual([
      [0, 0, { e: true }],
      [0, 1, { f: '1/0', n: '1/0', e: true }]
    ])
  })

  it('indexes extras by the row position, and normalises by the declared row number', () => {
    const cells = sheetCells(row(5, formulaCell('B5', 'B4')) + row(9, formulaCell('A9', 'A1')))
    expect(cells).toEqual([
      [0, 1, { f: 'B4', n: 'R[-1]C' }],
      [1, 0, { f: 'A1', n: 'R[-8]C' }]
    ])
  })

  it('counts rows itself when a row does not declare a usable number', () => {
    const body =
      `<row>${formulaCell('A1', 'A1')}</row>` +
      `<row r="0">${formulaCell('A2', 'A1')}</row>` +
      `<row r="x">${formulaCell('A3', 'A1')}</row>`
    expect(sheetCells(body).map((entry): unknown => Reflect.get(Object(entry[2]), 'n'))).toEqual([
      'RC',
      'R[-1]C',
      'R[-2]C'
    ])
  })

  it('stops recording extras at the ceiling, and keeps every value', () => {
    const body = row(1, ['A1', 'B1', 'C1'].map((ref) => formulaCell(ref, '1+1', '2')).join(''))
    const sheet = firstSheetOf(xlsxWithSheet(body), { maxMetaCells: 2 })
    expect(sheet['cells']).toHaveLength(2)
    expect(sheet.rows).toEqual([[2, 2, 2]])
  })
})

describe('the R1C1 form of a reference', () => {
  it('writes a relative reference as an offset from the cell that holds it', () => {
    expect(normalForm('C3', 'A1+C2')).toBe('R[-2]C[-2]+R[-1]C')
    expect(normalForm('A1', 'B2+C1+A3')).toBe('R[1]C[1]+RC[2]+R[2]C')
  })

  it('gives the same meaning at two positions the same text', () => {
    expect(normalForm('B6', 'SUM(A1:A5)')).toBe('SUM(R[-5]C[-1]:R[-1]C[-1])')
    expect(normalForm('B16', 'SUM(A11:A15)')).toBe(normalForm('B6', 'SUM(A1:A5)'))
  })

  it('keeps a pinned row or column absolute', () => {
    expect(normalForm('D5', '$A$1+$A2+A$1')).toBe('R1C1+R[-3]C1+R1C[-3]')
  })

  it('reads lower-case column letters', () => {
    expect(normalForm('A1', 'b2')).toBe('R[1]C[1]')
  })

  it('leaves function names, numbers and names that only look like references', () => {
    expect(normalForm('A1', 'LOG10(A1)+1.5E10')).toBe('LOG10(RC)+1.5E10')
    expect(normalForm('A1', 'A1B2+_A1+x.A1+A1.x+A1_')).toBe('A1B2+_A1+x.A1+A1.x+A1_')
    expect(normalForm('A1', 'ABCD1+A12345678')).toBe('ABCD1+A12345678')
  })

  it('leaves text inside double quotes alone, doubled quotes included', () => {
    expect(normalForm('A1', 'IF(A1="B2","C3",D4)')).toBe('IF(RC="B2","C3",R[3]C[3])')
    expect(normalForm('A1', 'IF(A1="say ""B2"" C3",B2,"D4')).toBe(
      'IF(RC="say ""B2"" C3",R[1]C[1],"D4'
    )
  })

  it('translates a reference behind a sheet name, quoted or not', () => {
    expect(normalForm('B2', "'My Sheet'!B2+Sheet1!A1")).toBe("'My Sheet'!RC+Sheet1!R[-1]C[-1]")
    expect(normalForm('A1', "'It''s A1'!A2")).toBe("'It''s A1'!R[1]C")
  })

  it('tells which kind of quote comes first', () => {
    expect(normalForm('A1', `A1+'B2'!C3+"D4"+E5`)).toBe(`RC+'B2'!R[2]C[2]+"D4"+R[4]C[4]`)
    expect(normalForm('A1', `A1+"B2"+'C3'!D4+E5`)).toBe(`RC+"B2"+'C3'!R[3]C[3]+R[4]C[4]`)
  })

  it('leaves a reference outside the sheet as written', () => {
    expect(normalForm('A1', 'XFE1+A1048577+A0')).toBe('XFE1+A1048577+A0')
    expect(normalForm('A1', 'XFD1048576')).toBe('R[1048575]C[16383]')
  })
})

describe('a shared formula', () => {
  it('reaches every follower, shifted to where the follower sits', () => {
    const cells = sheetCells(
      row(1, numberCell('A1', '1') + sharedMaster('B1', 'A1*2', 'B1:C2') + follower('C1')) +
        row(2, numberCell('A2', '3') + follower('B2'))
    )
    expect(cells).toEqual([
      [0, 1, { f: 'A1*2', n: 'RC[-1]*2' }],
      [0, 2, { f: 'B1*2', n: 'RC[-1]*2' }],
      [1, 1, { f: 'A2*2', n: 'RC[-1]*2' }]
    ])
  })

  it('moves relative parts and pins absolute ones', () => {
    const cells = sheetCells(
      row(1, sharedMaster('A1', 'B1+$B$2+C$3+$D4', 'A1:B3')) + row(3, follower('B3'))
    )
    expect(formulaText(cells[1]?.[2])).toBe('C3+$B$2+D$3+$D6')
  })

  it('crosses the 26-column boundary in both directions', () => {
    const cells = sheetCells(row(1, sharedMaster('B1', 'Z1+AA1', 'A1:C1') + follower('C1')))
    expect(formulaTexts(cells)).toEqual(['Z1+AA1', 'AA1+AB1'])
    const leftward = sheetCells(row(1, sharedMaster('B1', 'AA1', 'A1:B1')) + row(2, follower('A2')))
    expect(formulaText(leftward[1]?.[2])).toBe('Z2')
  })

  it('writes #REF! for a reference pushed off the sheet', () => {
    const cells = sheetCells(
      row(3, sharedMaster('B3', 'A2+B1+XFD1+A1048576', 'A1:C4')) +
        row(4, follower('A4') + follower('B4') + follower('C4'))
    )
    expect(formulaTexts(cells)).toEqual([
      'A2+B1+XFD1+A1048576',
      '#REF!+A2+XFC2+#REF!',
      'A3+B2+XFD2+#REF!',
      'B3+C2+#REF!+#REF!'
    ])
  })

  it('writes #REF! for a follower that sits above what its master reads', () => {
    const cells = sheetCells(
      row(3, sharedMaster('B3', 'B1+B2', 'B1:B3')) + row(1, follower('B1')) + row(2, follower('B2'))
    )
    expect(formulaTexts(cells)).toEqual(['B1+B2', '#REF!+#REF!', '#REF!+B1'])
  })

  it('reaches the last row of the sheet without calling it off the sheet', () => {
    const cells = sheetCells(
      row(1, sharedMaster('A1', 'B1048575+XFC1', 'A1:B2')) + row(2, follower('B2'))
    )
    expect(formulaText(cells[1]?.[2])).toBe('C1048576+XFD2')
  })

  it('leaves quoted text in the master untouched when it shifts', () => {
    const cells = sheetCells(
      row(1, sharedMaster('A1', 'CONCAT("B1",B1)', 'A1:A2')) + row(2, follower('A2'))
    )
    expect(formulaText(cells[1]?.[2])).toBe('CONCAT("B1",B2)')
  })

  it('gives a follower of an unknown group no formula', () => {
    expect(sheetCells(row(1, follower('A1', '7')))).toEqual([])
  })

  it('takes only a formula that declares its range as a master', () => {
    const body = row(1, '<c r="A1"><f t="shared" si="0">B1</f><v>1</v></c>' + follower('A2'))
    expect(sheetCells(body)).toEqual([[0, 0, { f: 'B1', n: 'RC[1]' }]])
  })

  it('keeps each group to its own master', () => {
    const body =
      row(
        1,
        '<c r="A1"><f t="shared" si="0" ref="A1:A2">C1</f><v>1</v></c>' +
          '<c r="B1"><f t="shared" si="1" ref="B1:B2">E5</f><v>1</v></c>'
      ) + row(2, follower('A2', '0') + follower('B2', '1'))
    expect(formulaTexts(sheetCells(body))).toEqual(['C1', 'E5', 'C2', 'E6'])
  })

  it('does not treat an array formula as a shared one', () => {
    const body = row(
      1,
      '<c r="A1"><f t="array" ref="A1:A2">B1*2</f><v>1</v></c>' +
        follower('B1') +
        '<c r="C1"><f t="shared"/><v>1</v></c>'
    )
    expect(sheetCells(body)).toEqual([[0, 0, { f: 'B1*2', n: 'RC[1]*2' }]])
  })

  it('reads a shared formula with no group id as group ""', () => {
    const body = row(
      1,
      '<c r="A1"><f t="shared" ref="A1:B1">C1</f><v>1</v></c>' +
        '<c r="B1"><f t="shared"/><v>1</v></c>'
    )
    expect(formulaTexts(sheetCells(body))).toEqual(['C1', 'D1'])
  })
})

describe('what a plain cell carries', () => {
  it('is nothing at all', () => {
    expect(
      sheetWith(row(1, numberCell('A1', '1') + numberCell('B1', 'x', ' t="str"')))['cells']
    ).toEqual([])
  })
})
