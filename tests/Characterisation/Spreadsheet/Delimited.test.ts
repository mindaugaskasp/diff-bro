import { describe, expect, it } from 'vitest'
import {
  csvComparable,
  delimitedKind,
  isCsvSide,
  isSameWorkbook,
  isXlsxSide,
  parseDelimited,
  sniffDelimiter,
  xlsxComparable
} from './subject'
import { upTo } from './xlsxParts'

const rows = (text: string, delimiter?: string): unknown =>
  parseDelimited(text, delimiter === undefined ? {} : { delimiter }).rows

const side = (name: string, content: string): Record<string, unknown> => ({ name, content })

const book = (sheets: unknown): Record<string, unknown> => ({
  name: 'book.xlsx',
  kind: 'spreadsheet',
  sheets
})

describe('parsing delimited text', () => {
  it('reads nothing from empty text', () => {
    expect(parseDelimited('')).toEqual({ rows: [], isTruncated: false })
    expect(parseDelimited('﻿')).toEqual({ rows: [], isTruncated: false })
  })

  it('closes an unterminated quoted field at the end of the text', () => {
    expect(rows('a,"unclosed')).toEqual([['a', 'unclosed']])
    expect(rows('a,"')).toEqual([['a', '']])
  })

  it('stops at the row ceiling and says so', () => {
    const text = upTo(10)
      .map((index) => `${String(index)},x`)
      .join('\n')
    const parsed = parseDelimited(text, { maxRows: 4 })
    expect(parsed.rows).toEqual([
      [0, 'x'],
      [1, 'x'],
      [2, 'x'],
      [3, 'x']
    ])
    expect(parsed.isTruncated).toBe(true)
  })

  it('does not call text that ends exactly at the ceiling truncated', () => {
    expect(parseDelimited('a\nb\n', { maxRows: 2 })).toEqual({
      rows: [['a'], ['b']],
      isTruncated: false
    })
    expect(parseDelimited('a\nb', { maxRows: 2 }).isTruncated).toBe(false)
    expect(parseDelimited('a\nb\nc', { maxRows: 2 }).isTruncated).toBe(true)
  })

  it('drops the fields of a row past the column ceiling', () => {
    const wide = upTo(16_390).map(String).join(',')
    const [first] = parseDelimited(wide).rows
    expect(first).toHaveLength(16_384)
    expect(first?.at(-1)).toBe(16_383)
  })

  it('splits plain rows and reads unquoted numbers as numbers', () => {
    expect(rows('a,b,c\n1,2.5,-3\n10.25,0.125,-7.50')).toEqual([
      ['a', 'b', 'c'],
      [1, 2.5, -3],
      [10.25, 0.125, -7.5]
    ])
  })

  it('keeps a quoted, zero-padded or otherwise unusual number as text', () => {
    expect(rows('"007",007,0,0.5,-0,1.,.5,1e3,+1,1 ,-,00')).toEqual([
      ['007', '007', 0, 0.5, -0, '1.', '.5', '1e3', '+1', '1 ', '-', '00']
    ])
  })

  it('honours quoted delimiters, line breaks and doubled quotes', () => {
    expect(rows('"a,b","line\nbreak","say ""hi"""')).toEqual([['a,b', 'line\nbreak', 'say "hi"']])
    expect(rows('"a\r\nb",c')).toEqual([['a\r\nb', 'c']])
  })

  it('treats a quote in the middle of a field as an ordinary character', () => {
    expect(rows('ab"c,d"e"')).toEqual([['ab"c', 'd"e"']])
  })

  it('keeps reading a field after its closing quote', () => {
    expect(rows('"a"b,c')).toEqual([['ab', 'c']])
    expect(rows('"12"3')).toEqual([['123']])
  })

  it('keeps a quoted empty field as text, and an unquoted one empty', () => {
    expect(rows('"",,x')).toEqual([['', '', 'x']])
  })

  it('reads every kind of line ending, without inventing a last row', () => {
    expect(rows('a,b\r\nc,d\r\n')).toEqual([
      ['a', 'b'],
      ['c', 'd']
    ])
    expect(rows('a\rb\nc')).toEqual([['a'], ['b'], ['c']])
    expect(rows('a\n\r\nb')).toEqual([['a'], [''], ['b']])
    expect(rows('a\n\rb')).toEqual([['a'], [''], ['b']])
    expect(rows('a\n\nb')).toEqual([['a'], [''], ['b']])
  })

  it('keeps empty fields and empty rows in place', () => {
    expect(rows('a,,c\n,,')).toEqual([
      ['a', '', 'c'],
      ['', '', '']
    ])
    expect(rows('a,')).toEqual([['a', '']])
    expect(rows(',')).toEqual([['', '']])
  })

  it('strips a byte order mark from the start only', () => {
    expect(rows('﻿id,name')).toEqual([['id', 'name']])
    expect(rows('id,﻿name')).toEqual([['id', '﻿name']])
  })

  it('splits on the delimiter it is given, and on a comma when given none', () => {
    expect(rows('a\tb\n1\t2', '\t')).toEqual([
      ['a', 'b'],
      [1, 2]
    ])
    expect(rows('a;b,c', ';')).toEqual([['a', 'b,c']])
    expect(rows('a;b,c')).toEqual([['a;b', 'c']])
  })
})

describe('sniffing the delimiter', () => {
  it('falls back to a comma when nothing separates anything', () => {
    expect(sniffDelimiter('just one column\nand another line')).toBe(',')
    expect(sniffDelimiter('')).toBe(',')
  })

  it('declines a delimiter whose rows disagree on their width', () => {
    expect(sniffDelimiter('a;b;c\n1;2')).toBe(',')
    expect(sniffDelimiter('a;b\n1;2\n3,4,5')).toBe(',')
  })

  it('picks the delimiter the head of the text parses with', () => {
    expect(sniffDelimiter('a;b;c\n1;2;3')).toBe(';')
    expect(sniffDelimiter('a\tb\n1\t2')).toBe('\t')
    expect(sniffDelimiter('a|b\n1|2')).toBe('|')
    expect(sniffDelimiter('a,b\n1,2')).toBe(',')
  })

  it('is not fooled by a delimiter inside a quoted field', () => {
    expect(sniffDelimiter('"a,b";c\n"d,e";f')).toBe(';')
  })

  it('prefers the reading with more columns, and the earlier candidate on a tie', () => {
    expect(sniffDelimiter('a;b;c,d\n1;2;3,4')).toBe(';')
    expect(sniffDelimiter('a,b;c\n1,2;3')).toBe(',')
    expect(sniffDelimiter('a\tb|c\n1\t2|3')).toBe('\t')
  })

  it('judges by the first twenty rows only', () => {
    const head = upTo(20)
      .map(() => 'a;b')
      .join('\n')
    expect(sniffDelimiter(`${head}\nc;d;e`)).toBe(';')
    const shorter = upTo(19)
      .map(() => 'a;b')
      .join('\n')
    expect(sniffDelimiter(`${shorter}\nc;d;e`)).toBe(',')
  })
})

describe('offering the grid for two sides', () => {
  it('declines when a side is missing, not delimited, or blank', () => {
    expect(delimitedKind(null, side('b.csv', 'x,y'))).toBeNull()
    expect(delimitedKind(side('a.csv', 'x,y'), null)).toBeNull()
    expect(delimitedKind(side('a.csv', 'x,y'), side('b.txt', 'x,y'))).toBeNull()
    expect(delimitedKind(side('a.csv', '   '), side('b.csv', 'x,y'))).toBeNull()
    expect(delimitedKind({ name: 'a.csv' }, side('b.csv', 'x,y'))).toBeNull()
    expect(delimitedKind({ content: 'x,y' }, side('b.csv', 'x,y'))).toBeNull()
    expect(delimitedKind(side('a.csv.txt', 'x,y'), side('b.csv', 'x,y'))).toBeNull()
    expect(delimitedKind(side('csv', 'x,y'), side('b.csv', 'x,y'))).toBeNull()
  })

  it('declines when the two sides parse differently', () => {
    expect(delimitedKind(side('a.csv', 'x,y'), side('b.csv', 'x;y\n1;2'))).toBeNull()
    expect(delimitedKind(side('a.csv', 'x,y'), side('b.tsv', 'x,y'))).toBeNull()
  })

  it('answers with the delimiter both sides parse as', () => {
    expect(delimitedKind(side('a.csv', 'x,y\n1,2'), side('b.CSV', 'x,y\n3,4'))).toBe(',')
    expect(delimitedKind(side('a.csv', 'x;y\n1;2'), side('b.csv', 'x;y'))).toBe(';')
  })

  it('reads the extension at the end of the name only', () => {
    expect(delimitedKind(side('a.tsv.csv', 'x;y\n1;2'), side('b.tsv.csv', 'x;y\n1;2'))).toBe(';')
  })

  it('reads a .tsv as tab-separated whatever it holds', () => {
    expect(delimitedKind(side('a.tsv', 'x,y'), side('b.TSV', 'x;y'))).toBe('\t')
  })
})

describe('delimited text as a comparable', () => {
  it('claims a side only once a delimiter is decided and the side holds text', () => {
    expect(isCsvSide(side('a.csv', 'a,b'), null)).toBe(false)
    expect(isCsvSide(side('a.csv', 'a,b'), '')).toBe(false)
    expect(isCsvSide({ name: 'x.csv' }, ',')).toBe(false)
    expect(isCsvSide(null, ',')).toBe(false)
    expect(isCsvSide(side('a.csv', 'a,b'), ',')).toBe(true)
    expect(isCsvSide(side('a.csv', ''), ',')).toBe(true)
  })

  it('turns the text into one sheet with a fixed name', () => {
    expect(csvComparable(side('left.csv', 'id;qty\n1;7'), ';')).toEqual({
      kind: 'spreadsheet',
      sheets: [
        {
          name: 'Data',
          rows: [
            ['id', 'qty'],
            [1, 7]
          ],
          cells: [],
          hiddenRows: [],
          truncated: false
        }
      ]
    })
  })
})

describe('a parsed workbook as a comparable', () => {
  it('claims only a side main marked as a spreadsheet', () => {
    expect(isXlsxSide({ name: 'a.xlsx', content: 'hi' })).toBe(false)
    expect(isXlsxSide({ name: 'a.xlsx', kind: 'text' })).toBe(false)
    expect(isXlsxSide(null)).toBe(false)
    expect(isXlsxSide(book([]))).toBe(true)
  })

  it('hands the sheets over as they are, or none when the side has none', () => {
    const sheets = [{ name: 'S1', rows: [['a', 1]] }]
    const comparable = xlsxComparable(book(sheets))
    expect(comparable).toEqual({ kind: 'spreadsheet', sheets })
    expect(comparable.sheets).toBe(sheets)
    expect(xlsxComparable({ name: 'x.xlsx', kind: 'spreadsheet' })).toEqual({
      kind: 'spreadsheet',
      sheets: []
    })
  })

  it('tells a changed grid from an unchanged one', () => {
    const grid = (cell: number): Record<string, unknown> =>
      book([{ name: 'S1', rows: [['a', cell]] }])
    expect(isSameWorkbook(grid(2), grid(1))).toBe(false)
    expect(isSameWorkbook(grid(1), null)).toBe(false)
    expect(isSameWorkbook(null, grid(1))).toBe(false)
    expect(isSameWorkbook(book([{ name: 'S1', rows: [] }]), book([]))).toBe(false)
    expect(isSameWorkbook(grid(1), { name: 'x', kind: 'spreadsheet' })).toBe(false)
    expect(isSameWorkbook(grid(1), grid(1))).toBe(true)
    expect(isSameWorkbook(null, null)).toBe(true)
    expect(isSameWorkbook(null, { name: 'x' })).toBe(true)
  })

  it('compares the grid and nothing else of the side', () => {
    const sheets = [{ name: 'S1', rows: [[1]] }]
    expect(isSameWorkbook({ name: 'a.xlsx', sheets }, { name: 'b.xlsx', sheets, size: 9 })).toBe(
      true
    )
  })
})
