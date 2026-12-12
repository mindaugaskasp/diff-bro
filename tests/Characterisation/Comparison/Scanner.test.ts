import { describe, expect, it } from 'vitest'
import { digestOf, scanOf } from './coreSubject'

describe("a line's digest", () => {
  it('is the same for the same bytes and differs for others', () => {
    expect(digestOf('hello')).toEqual(digestOf('hello'))
    expect(digestOf('hellp')).not.toEqual(digestOf('hello'))
    expect(digestOf('ab')).not.toEqual(digestOf('ba'))
  })

  it('is 64-bit FNV-1a, in two unsigned 32-bit lanes', () => {
    expect(digestOf('')).toEqual({ high: 0xcbf29ce4, low: 0x84222325 })
    expect(digestOf('a')).toEqual({ high: 0xaf63dc4c, low: 0x8601ec8c })
    expect(digestOf('foobar')).toEqual({ high: 0x85944171, low: 0xf73967e8 })
  })

  it('fills both lanes, and covers bytes past ASCII', () => {
    const highs = new Set<number>()
    const lows = new Set<number>()
    for (let line = 0; line < 200; line += 1) {
      const { high, low } = digestOf(`line ${line.toString()}`)
      highs.add(high)
      lows.add(low)
    }
    expect(highs.size).toBeGreaterThan(150)
    expect(lows.size).toBeGreaterThan(150)
    expect(digestOf('héllo')).not.toEqual(digestOf('hello'))
  })
})

describe('the line scanner', () => {
  it('finds nothing in an empty stream', () => {
    expect(scanOf('')).toMatchObject({ lines: [], count: 0, isFull: false, bytesSeen: 0 })
  })

  it('ends a line at its terminator, so a trailing newline makes no line of its own', () => {
    expect(scanOf('a\n').texts).toEqual(['a'])
    expect(scanOf('a\nb').texts).toEqual(['a', 'b'])
    expect(scanOf('one\ntwo\nthree').lines[2]).toMatchObject({ offset: 8, length: 5 })
  })

  it('counts a bare newline as one empty line', () => {
    expect(scanOf('\n').texts).toEqual([''])
    expect(scanOf('a\n\nb').texts).toEqual(['a', '', 'b'])
  })

  it('strips a CRLF terminator from the content', () => {
    const scan = scanOf('one\r\ntwo\r\n')
    expect(scan.texts).toEqual(['one', 'two'])
    expect(scan.lines.map((line) => [line.offset, line.length])).toEqual([
      [0, 3],
      [5, 3]
    ])
  })

  it('keeps a CR that is not followed by an LF as content', () => {
    expect(scanOf('a\rb\n').texts).toEqual(['a\rb'])
    expect(scanOf('a\r\r\n').texts).toEqual(['a\r'])
    expect(scanOf('tail\r').lines).toEqual([{ offset: 0, length: 5, ...digestOf('tail\r') }])
  })

  it('digests each line as its content alone, so LF and CRLF files agree', () => {
    const plain = scanOf('alpha\nbeta\ngamma\n').lines.map(({ high, low }) => ({ high, low }))
    const windows = scanOf('alpha\r\nbeta\r\ngamma\r\n').lines.map(({ high, low }) => ({
      high,
      low
    }))
    expect(windows).toEqual(plain)
    expect(plain).toEqual(['alpha', 'beta', 'gamma'].map(digestOf))
  })

  it.each([1, 2, 3, 5, 7, 64])('finds the same lines fed %i bytes at a time', (chunk) => {
    const text = 'alpha\nbeta\r\n\r\ngamma\rstill gamma\ndelta'
    expect(scanOf(text, { chunk }).lines).toEqual(scanOf(text).lines)
    expect(scanOf(text, { chunk }).texts).toEqual([
      'alpha',
      'beta',
      '',
      'gamma\rstill gamma',
      'delta'
    ])
  })

  it('carries a CRLF, and a line longer than a read, across reads', () => {
    expect(scanOf('one\r\ntwo', { chunk: 4 }).texts).toEqual(['one', 'two'])
    const long = 'x'.repeat(5000)
    const scan = scanOf(`${long}\nshort`, { chunk: 97 })
    expect(scan.texts).toEqual([long, 'short'])
    expect(scan.lines[0]).toMatchObject({ length: 5000, ...digestOf(long) })
  })

  it('stops at the line cap and says it is full', () => {
    expect(scanOf('a\nb\nc\nd\ne\n', { maxLines: 3 })).toMatchObject({
      texts: ['a', 'b', 'c'],
      isFull: true,
      count: 3
    })
    expect(scanOf('a\nb\n', { maxLines: 2 })).toMatchObject({ isFull: false, count: 2 })
    expect(scanOf('a\nb\nc', { maxLines: 2 })).toMatchObject({ isFull: true, count: 2 })
  })

  it('counts bytes, not characters', () => {
    const scan = scanOf('héllo\nwörld\n')
    expect(scan.lines[1]?.offset).toBe(Buffer.byteLength('héllo\n'))
    expect(scan.texts).toEqual(['héllo', 'wörld'])
    expect(scan.bytesSeen).toBe(Buffer.byteLength('héllo\nwörld\n'))
  })
})
