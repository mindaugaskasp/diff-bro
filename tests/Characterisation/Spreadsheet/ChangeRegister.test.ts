import { describe, expect, it } from 'vitest'
import { type Row, changeRegister, diffWorkbooks, registerCsv } from './subject'

const HEADER = ['Sheet', 'Cell', 'Column', 'Change', 'Before', 'After']

const sheet = (
  name: string,
  rows: readonly Row[],
  cells: unknown[] = []
): { name: string; rows: readonly Row[]; cells: unknown[] } => ({
  name,
  rows,
  cells
})

const bodyOf = (left: readonly Row[], right: readonly Row[]): string[][] =>
  changeRegister(diffWorkbooks([sheet('S', left)], [sheet('S', right)])).slice(1)

const sheetBefore = (name: string): ReturnType<typeof sheet> =>
  sheet(name, [
    ['Name', 'N'],
    ['x', 1]
  ])
const sheetAfter = (name: string, count: number): ReturnType<typeof sheet> =>
  sheet(name, [
    ['Name', 'N'],
    ['x', count]
  ])

describe('the changes of a workbook as a table', () => {
  it('is a header alone where the sheets match, or where there are none', () => {
    const same = [
      sheet('S', [
        ['A', 'B'],
        [1, 2]
      ])
    ]
    expect(changeRegister(diffWorkbooks(same, same))).toEqual([HEADER])
    expect(changeRegister([])).toEqual([HEADER])
    expect(changeRegister()).toEqual([HEADER])
  })

  it('names a changed cell by its reference, its column, and what it held on each side', () => {
    expect(
      bodyOf(
        [
          ['Metric', 'Q1'],
          ['Revenue', 100]
        ],
        [
          ['Metric', 'Q1'],
          ['Revenue', 140]
        ]
      )
    ).toEqual([['S', 'B2', 'Q1', 'Value', '100', '140']])
  })

  it('lists each changed cell of a row, in column order', () => {
    expect(
      bodyOf(
        [
          ['K', 'A', 'B'],
          ['x', 1, 2]
        ],
        [
          ['K', 'A', 'B'],
          ['x', 5, 6]
        ]
      )
    ).toEqual([
      ['S', 'B2', 'A', 'Value', '1', '5'],
      ['S', 'C2', 'B', 'Value', '2', '6']
    ])
  })

  it('tells a changed formula from a changed value', () => {
    const left = [
      sheet(
        'S',
        [
          ['A', 'Total'],
          ['x', 3]
        ],
        [[1, 1, { f: 'A2+1', n: 'RC[-1]+1' }]]
      )
    ]
    const right = [
      sheet('S', [
        ['A', 'Total'],
        ['x', 3]
      ])
    ]
    expect(changeRegister(diffWorkbooks(left, right)).slice(1)).toEqual([
      ['S', 'B2', 'Total', 'Formula', '3', '3']
    ])
  })

  it('gives a row that came or went one line, with its cells joined and the empty ones left out', () => {
    expect(
      bodyOf(
        [
          ['Name', 'N', 'M'],
          ['keep', 1, 0],
          ['gone', 2, null]
        ],
        [
          ['Name', 'N', 'M'],
          ['keep', 1, 0],
          ['new', '', 3]
        ]
      )
    ).toEqual([
      ['S', '3', '', 'Row removed', 'gone | 2', ''],
      ['S', '3', '', 'Row added', '', 'new | 3']
    ])
  })

  it('gives a column that came or went one line, ahead of the rows, and not one a row', () => {
    expect(
      bodyOf(
        [
          ['A', 'B'],
          [1, 2],
          [3, 4]
        ],
        [
          ['A', 'New', 'B'],
          [1, 9, 2],
          [3, 9, 4]
        ]
      )
    ).toEqual([['S', '', 'New', 'Column added', '', '']])
    expect(
      bodyOf(
        [
          ['A', 'Old', 'B'],
          [1, 9, 2]
        ],
        [
          ['A', 'B'],
          [1, 2]
        ]
      )
    ).toEqual([['S', '', 'Old', 'Column removed', '', '']])
  })

  it('names the sheet each change came from, sheet after sheet', () => {
    const told = changeRegister(
      diffWorkbooks(
        [sheetBefore('One'), sheetBefore('Two')],
        [sheetAfter('One', 2), sheetAfter('Two', 3)]
      )
    )
    expect(told.slice(1).map((row) => [row[0], row[5]])).toEqual([
      ['One', '2'],
      ['Two', '3']
    ])
  })
})

describe('a table as CSV', () => {
  it('separates fields with commas and rows with CRLF', () => {
    expect(
      registerCsv([
        ['a', 'b'],
        ['c', 'd']
      ])
    ).toBe('a,b\r\nc,d')
    expect(registerCsv([])).toBe('')
  })

  it('quotes a field that holds a comma, a quote or a line break, doubling its quotes', () => {
    expect(registerCsv([['plain', 'a,b', 'say "hi"', 'two\nlines', 'cr\rhere']])).toBe(
      'plain,"a,b","say ""hi""","two\nlines","cr\rhere"'
    )
  })

  it('writes what is no text as text, and nothing for nothing', () => {
    expect(registerCsv([[5, true, null, undefined]])).toBe('5,true,,')
  })

  it('puts an apostrophe before a field a spreadsheet would run as a formula', () => {
    expect(registerCsv([['=1+1', '+A1', '-A1', '@SUM(A1)', '\tx', 'a=b', ' =1']])).toBe(
      "'=1+1,'+A1,'-A1,'@SUM(A1),'\tx,a=b, =1"
    )
    expect(registerCsv([['=HYPERLINK("http://x","go")']])).toBe(
      '"\'=HYPERLINK(""http://x"",""go"")"'
    )
    expect(registerCsv([['\rx']])).toBe('"\'\rx"')
    expect(registerCsv([[-5]])).toBe("'-5")
  })
})
