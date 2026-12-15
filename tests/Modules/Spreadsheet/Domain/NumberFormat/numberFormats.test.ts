import { describe, expect, it } from 'vitest'
import { builtinFormatCode } from '../../../../../src/Modules/Spreadsheet/Domain/NumberFormat/builtinFormatCode'
import { formatBodyOf } from '../../../../../src/Modules/Spreadsheet/Domain/NumberFormat/formatBodyOf'
import { formatKindOf } from '../../../../../src/Modules/Spreadsheet/Domain/NumberFormat/formatKindOf'
import { isTemporalFormat } from '../../../../../src/Modules/Spreadsheet/Domain/NumberFormat/isTemporalFormat'

describe('builtinFormatCode', () => {
  it('knows the ids Excel never writes into styles.xml, and no other', () => {
    expect(builtinFormatCode(14)).toBe('mm-dd-yy')
    expect(builtinFormatCode(10)).toBe('0.00%')
    expect(builtinFormatCode(0)).toBe('')
    expect(builtinFormatCode(999)).toBe('')
  })
})

describe('formatBodyOf', () => {
  it('keeps the first section and drops what is decoration', () => {
    expect(formatBodyOf('0.0 "days";[Red]-0.0')).toBe('0.0 ')
    expect(formatBodyOf(String.raw`yyyy\-mm\-dd`)).toBe('yyyymmdd')
    expect(formatBodyOf('[$€-2]#,##0.00')).toBe('#,##0.00')
    expect(formatBodyOf('')).toBe('')
  })
})

describe('formatKindOf', () => {
  it.each([
    ['yyyy-mm-dd', 'date'],
    ['d-mmm', 'date'],
    ['h:mm:ss', 'time'],
    ['[h]:mm:ss', 'time'],
    ['[mm]:00', 'time'],
    ['m/d/yy h:mm', 'datetime'],
    ['0.00%', 'percent'],
    ['#,##0.00', 'other'],
    ['General', 'other'],
    ['', 'other'],
    ['#,##0;[Red]-#,##0', 'other'],
    ['0.0 "days"', 'other'],
    ['0;yyyy', 'other']
  ])('reads %s as %s', (code, kind) => {
    expect(formatKindOf(code)).toBe(kind)
  })
})

describe('isTemporalFormat', () => {
  it('tells a format whose number is a date serial from one whose number is an amount', () => {
    expect(['yyyy-mm-dd', 'h:mm:ss', 'm/d/yy h:mm'].map(isTemporalFormat)).toEqual([
      true,
      true,
      true
    ])
    expect(['0.00%', '#,##0.00', ''].map(isTemporalFormat)).toEqual([false, false, false])
  })
})
