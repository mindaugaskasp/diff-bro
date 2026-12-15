import { describe, expect, it } from 'vitest'
import { delimitedKind } from '../../../../../src/Modules/Spreadsheet/Domain/Delimited/delimitedKind'
import { DelimitedParser } from '../../../../../src/Modules/Spreadsheet/Domain/Delimited/DelimitedParser'
import { sniffDelimiter } from '../../../../../src/Modules/Spreadsheet/Domain/Delimited/sniffDelimiter'

const rows = (text: string, delimiter = ','): unknown =>
  new DelimitedParser(delimiter).parse(text).rows

const side = (name: string, content: string): { name: string; content: string } => ({
  name,
  content
})

describe('DelimitedParser', () => {
  it('splits rows and reads unquoted numbers as numbers', () => {
    expect(rows('a,b\n1,2.5\n-3,007')).toEqual([
      ['a', 'b'],
      [1, 2.5],
      [-3, '007']
    ])
  })

  it('honours quotes: delimiters, line breaks and doubled quotes inside them', () => {
    expect(rows('"a,b","line\nbreak","say ""hi""","7"')).toEqual([
      ['a,b', 'line\nbreak', 'say "hi"', '7']
    ])
    expect(rows('a,"unclosed')).toEqual([['a', 'unclosed']])
  })

  it('reads a quote that does not open a field as an ordinary character', () => {
    expect(rows('ab"c,5" pipe,"a"b')).toEqual([['ab"c', '5" pipe', 'ab']])
  })

  it('reads every line ending, keeps empty rows, and strips a leading byte order mark', () => {
    expect(rows('﻿a\r\nb\rc\n\nd\n')).toEqual([['a'], ['b'], ['c'], [''], ['d']])
    expect(rows('')).toEqual([])
  })

  it('stops at its row ceiling and says so', () => {
    const parser = new DelimitedParser(',', 2)
    expect(parser.parse('a\nb\nc')).toEqual({ rows: [['a'], ['b']], isTruncated: true })
    expect(parser.parse('a\nb')).toEqual({ rows: [['a'], ['b']], isTruncated: false })
  })

  it('starts afresh on each text it is given', () => {
    const parser = new DelimitedParser(';')
    expect(parser.parse('a;"open').rows).toEqual([['a', 'open']])
    expect(parser.parse('b;c').rows).toEqual([['b', 'c']])
  })

  it('drops the fields of a row past column 16,384', () => {
    const wide = Array.from({ length: 16_390 }, () => 'x').join(',')
    expect(new DelimitedParser(',').parse(wide).rows[0]).toHaveLength(16_384)
  })
})

describe('sniffDelimiter', () => {
  it('picks the delimiter that gives every row the same width above one', () => {
    expect(sniffDelimiter('a;b;c\n1;2;3')).toBe(';')
    expect(sniffDelimiter('a\tb\n1\t2')).toBe('\t')
    expect(sniffDelimiter('a|b\n1|2')).toBe('|')
    expect(sniffDelimiter('"a,b";c\n"d,e";f')).toBe(';')
  })

  it('falls back to a comma, and prefers more columns, then the earlier candidate', () => {
    expect(sniffDelimiter('one column\nanother')).toBe(',')
    expect(sniffDelimiter('a;b;c\n1;2')).toBe(',')
    expect(sniffDelimiter('a;b;c,d\n1;2;3,4')).toBe(';')
    expect(sniffDelimiter('a,b;c\n1,2;3')).toBe(',')
  })
})

describe('delimitedKind', () => {
  it('answers the delimiter both sides parse as', () => {
    expect(delimitedKind(side('a.csv', 'x;y\n1;2'), side('b.CSV', 'x;y'))).toBe(';')
    expect(delimitedKind(side('a.tsv', 'x,y'), side('b.tsv', 'x;y'))).toBe('\t')
  })

  it('declines a missing, blank, differently parsed or otherwise named side', () => {
    expect(delimitedKind(null, side('b.csv', 'x,y'))).toBeNull()
    expect(delimitedKind(side('a.csv', 'x,y'), undefined)).toBeNull()
    expect(delimitedKind(side('a.csv', '  '), side('b.csv', 'x,y'))).toBeNull()
    expect(delimitedKind(side('a.csv', 'x,y'), side('b.csv', 'x;y\n1;2'))).toBeNull()
    expect(delimitedKind(side('a.csv', 'x,y'), side('b.txt', 'x,y'))).toBeNull()
    expect(delimitedKind({ name: 'a.csv' }, { content: 'x,y' })).toBeNull()
  })
})
