import { describe, expect, it } from 'vitest'
import { columnIndexOf } from '../../../../../src/Modules/Spreadsheet/Domain/Formula/columnIndexOf'
import { columnName } from '../../../../../src/Modules/Spreadsheet/Domain/Formula/columnName'
import { isOnSheet } from '../../../../../src/Modules/Spreadsheet/Domain/Formula/isOnSheet'
import { mapFormulaReferences } from '../../../../../src/Modules/Spreadsheet/Domain/Formula/mapFormulaReferences'
import { shiftFormula } from '../../../../../src/Modules/Spreadsheet/Domain/Formula/shiftFormula'
import { toR1C1 } from '../../../../../src/Modules/Spreadsheet/Domain/Formula/toR1C1'

const markReferences = (text: string): string => mapFormulaReferences(text, () => '#')

describe('columnName and columnIndexOf', () => {
  it('count in bijective base 26, each undoing the other', () => {
    expect([0, 25, 26, 27, 701, 702, 16_383].map(columnName)).toEqual([
      'A',
      'Z',
      'AA',
      'AB',
      'ZZ',
      'AAA',
      'XFD'
    ])
    expect(['A1', 'B12', 'Z9', 'AA1', 'AB2', 'XFD1'].map(columnIndexOf)).toEqual([
      0, 1, 25, 26, 27, 16_383
    ])
  })

  it('answer -1 for a reference with no capital-letter prefix', () => {
    expect(['123', '', 'a1', '[1'].map(columnIndexOf)).toEqual([-1, -1, -1, -1])
  })
})

describe('isOnSheet', () => {
  it('holds the sheet to XFD and row 1,048,576, counted from 1', () => {
    expect(isOnSheet(1, 1)).toBe(true)
    expect(isOnSheet(16_384, 1_048_576)).toBe(true)
    expect(isOnSheet(0, 1)).toBe(false)
    expect(isOnSheet(1, 0)).toBe(false)
    expect(isOnSheet(16_385, 1)).toBe(false)
    expect(isOnSheet(1, 1_048_577)).toBe(false)
  })
})

describe('mapFormulaReferences', () => {
  it('hands each reference over in parts, and leaves quoted text alone', () => {
    const seen: unknown[] = []
    const mapped = mapFormulaReferences(`$A1+b$2&"C3"&'D4'!E5`, (reference) => {
      seen.push(reference)
      return '#'
    })
    expect(mapped).toBe(`#+#&"C3"&'D4'!#`)
    expect(seen).toEqual([
      { written: '$A1', columnPin: '$', rowPin: '', column: 1, row: 1 },
      { written: 'b$2', columnPin: '', rowPin: '$', column: 2, row: 2 },
      { written: 'E5', columnPin: '', rowPin: '', column: 5, row: 5 }
    ])
  })

  it('reads a doubled quote as an escape, and an unclosed quote to the end', () => {
    expect(markReferences('"a""B1"&C1')).toBe('"a""B1"&#')
    expect(markReferences(`'it''s A1'!B1`)).toBe(`'it''s A1'!#`)
    expect(markReferences('A1&"B1')).toBe('#&"B1')
    expect(markReferences('')).toBe('')
  })

  it('does not take a function name, a number or a name for a reference', () => {
    expect(markReferences('LOG10(A1)+1.5E10+A1B2+_A1+x.A1+ABCD1')).toBe(
      'LOG10(#)+1.5E10+A1B2+_A1+x.A1+ABCD1'
    )
  })
})

describe('toR1C1', () => {
  it('writes a relative reference as an offset and keeps a pinned one absolute', () => {
    expect(toR1C1('A1+C2', 2, 2)).toBe('R[-2]C[-2]+R[-1]C')
    expect(toR1C1('$A$1+$A2+A$1', 4, 3)).toBe('R1C1+R[-3]C1+R1C[-3]')
  })

  it('gives one meaning at two positions one text', () => {
    expect(toR1C1('SUM(A1:A5)', 5, 1)).toBe(toR1C1('SUM(A11:A15)', 15, 1))
  })

  it('leaves a reference outside the sheet as written', () => {
    expect(toR1C1('XFE1+A1048577+A0', 0, 0)).toBe('XFE1+A1048577+A0')
  })
})

describe('shiftFormula', () => {
  it('moves relative parts and pins absolute ones', () => {
    expect(shiftFormula('A1+$B$2+C$3', 2, 1)).toBe('B3+$B$2+D$3')
    expect(shiftFormula('Z1', 0, 1)).toBe('AA1')
    expect(shiftFormula('AA1', 0, -1)).toBe('Z1')
  })

  it('answers the text itself for no movement', () => {
    expect(shiftFormula('sum(a1:B2)', 0, 0)).toBe('sum(a1:B2)')
    expect(shiftFormula('a1', 1, 0)).toBe('A2')
    expect(shiftFormula('a1', 0, 1)).toBe('B1')
  })

  it('writes #REF! for a reference pushed off the sheet', () => {
    expect(shiftFormula('A1', -5, 0)).toBe('#REF!')
    expect(shiftFormula('A1', 0, -1)).toBe('#REF!')
    expect(shiftFormula('XFD1', 0, 1)).toBe('#REF!')
    expect(shiftFormula('A1048576', 1, 0)).toBe('#REF!')
  })
})
