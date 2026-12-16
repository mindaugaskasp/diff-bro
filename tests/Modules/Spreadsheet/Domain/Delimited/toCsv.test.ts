import { describe, expect, it } from 'vitest'
import { toCsv } from '../../../../../src/Modules/Spreadsheet/Domain/Delimited/toCsv'

describe('toCsv', () => {
  it('joins fields with commas and rows with CRLF', () => {
    expect(
      toCsv([
        ['a', 'b'],
        ['c', 'd']
      ])
    ).toBe('a,b\r\nc,d')
  })

  it('writes numbers and booleans as text, and anything else as an empty field', () => {
    expect(toCsv([[1.5, true, false, null, undefined, { cell: 1 }]])).toBe('1.5,true,false,,,')
  })

  // These came from a file the person did not write: a field that would open as a formula is text.
  it.each([
    ['=SUM(A1)', "'=SUM(A1)"],
    ['+1', "'+1"],
    ['-1', "'-1"],
    ['@cmd', "'@cmd"],
    ['\tx', "'\tx"],
    ['\rx', `"'\rx"`]
  ])('neutralises a field opening with a formula character: %j', (field, written) => {
    expect(toCsv([[field]])).toBe(written)
  })

  it('leaves a field whose formula character is not at its start alone', () => {
    expect(toCsv([['a=1', 'x-y']])).toBe('a=1,x-y')
  })

  it.each([
    ['a,b', '"a,b"'],
    ['line\nbreak', '"line\nbreak"'],
    ['say "hi"', '"say ""hi"""'],
    ['carriage\rreturn', '"carriage\rreturn"']
  ])('quotes %j as %j', (field, written) => {
    expect(toCsv([[field]])).toBe(written)
  })

  it('quotes a neutralised field that also needs quoting', () => {
    expect(toCsv([['=a,b']])).toBe(`"'=a,b"`)
  })

  it('writes nothing for no rows', () => {
    expect(toCsv([])).toBe('')
  })
})
