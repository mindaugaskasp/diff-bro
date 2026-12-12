import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { type FileIndex, MAX_INDEXED_LINES, MAX_LINE_BYTES, digestOf, indexOf } from './coreSubject'

let folder = ''

beforeAll(() => {
  folder = mkdtempSync(join(tmpdir(), 'diffbro-index-'))
})

afterAll(() => {
  rmSync(folder, { recursive: true, force: true })
})

function fileOf(name: string, contents: string): string {
  const path = join(folder, name)
  writeFileSync(path, contents)
  return path
}

const allLines = (index: FileIndex): Promise<string[]> => index.lines(0, index.count)
const numberedLines = (count: number, prefix: string): string[] =>
  Array.from({ length: count }, (_unused, line) => `${prefix}${line.toString()}`)

describe("a file's line index", () => {
  it('holds four million lines a side at most, and shows sixty-four kilobytes of a line', () => {
    expect(MAX_INDEXED_LINES).toBe(4_000_000)
    expect(MAX_LINE_BYTES).toBe(65_536)
  })

  it('has no lines for an empty file', async () => {
    const index = await indexOf(fileOf('empty.txt', ''))
    expect(index).toMatchObject({ count: 0, bytesScanned: 0, isTruncated: false })
    expect(await allLines(index)).toEqual([])
  })

  it('finds the lines of an LF file, with or without a final newline', async () => {
    const index = await indexOf(fileOf('lf.txt', 'one\ntwo\nthree\n'))
    expect(index).toMatchObject({
      count: 3,
      offsets: [0, 4, 8],
      lengths: [3, 3, 5],
      bytesScanned: 14
    })
    expect(await allLines(index)).toEqual(['one', 'two', 'three'])
    expect(await allLines(await indexOf(fileOf('notrail.txt', 'one\ntwo')))).toEqual(['one', 'two'])
  })

  it('strips CRLF terminators, and digests each line as its content alone', async () => {
    const windows = await indexOf(fileOf('crlf.txt', 'alpha\r\nbeta\r\n'))
    const plain = await indexOf(fileOf('lf2.txt', 'alpha\nbeta\n'))
    expect(await allLines(windows)).toEqual(['alpha', 'beta'])
    expect(windows.digests).toEqual(plain.digests)
    expect(plain.digests).toEqual([digestOf('alpha'), digestOf('beta')])
  })

  it.each([1, 2, 3, 7, 64, 4096])('is the same read %i bytes at a time', async (chunkSize) => {
    const path = fileOf('chunky.txt', 'alpha\nbeta\r\n\r\ngamma\rstill\ndelta')
    const whole = await indexOf(path)
    const split = await indexOf(path, { chunkSize })
    expect(await allLines(split)).toEqual(['alpha', 'beta', '', 'gamma\rstill', 'delta'])
    expect(split.offsets).toEqual(whole.offsets)
    expect(split.digests).toEqual(whole.digests)
  })

  it('indexes one line spanning many reads', async () => {
    const long = 'z'.repeat(40_000)
    const index = await indexOf(fileOf('long.txt', `${long}\nafter\n`), { chunkSize: 1024 })
    expect(await allLines(index)).toEqual([long, 'after'])
  })

  it('clips a line past what can be shown, and still digests the whole of it', async () => {
    const head = 'p'.repeat(MAX_LINE_BYTES)
    const first = await indexOf(fileOf('clip-a.txt', `${head}AAA\ntail\n`))
    const second = await indexOf(fileOf('clip-b.txt', `${head}BBB\ntail\n`))
    expect(first.lengths).toEqual([MAX_LINE_BYTES, 4])
    expect(await allLines(first)).toEqual([head, 'tail'])
    expect(first.digests[0]).not.toEqual(second.digests[0])
    expect(first.digests[0]).toEqual(digestOf(`${head}AAA`))
  })

  it('stops at the line cap and says it was cut short', async () => {
    const path = fileOf('capped.txt', numberedLines(500, 'line ').join('\n'))
    const capped = await indexOf(path, { maxLines: 100 })
    expect(capped).toMatchObject({ count: 100, isTruncated: true })
    expect((await allLines(capped)).at(-1)).toBe('line 99')
    expect(await indexOf(path, { maxLines: 500 })).toMatchObject({ count: 500, isTruncated: false })
  })

  it('counts bytes, not characters', async () => {
    const index = await indexOf(fileOf('utf8.txt', 'héllo\nwörld\n'))
    expect(index.offsets[1]).toBe(Buffer.byteLength('héllo\n'))
    expect(await allLines(index)).toEqual(['héllo', 'wörld'])
  })

  it('grows past the room it starts with, more than once', async () => {
    const index = await indexOf(fileOf('grown.txt', numberedLines(5000, 'l').join('\n')))
    expect(index.count).toBe(5000)
    expect(await index.lines(1023, 1025)).toEqual(['l1023', 'l1024'])
    expect(await index.lines(4998, 5000)).toEqual(['l4998', 'l4999'])
  })
})

describe('reading lines back through the index', () => {
  let index: FileIndex

  beforeAll(async () => {
    index = await indexOf(fileOf('window.txt', `${numberedLines(100, 'row ').join('\n')}\n`))
  })

  it('serves a window from the middle', async () => {
    expect(await index.lines(10, 13)).toEqual(['row 10', 'row 11', 'row 12'])
  })

  it('clamps a range that runs past either end', async () => {
    expect(await index.lines(98, 500)).toEqual(['row 98', 'row 99'])
    expect(await index.lines(-20, 2)).toEqual(['row 0', 'row 1'])
    expect(await index.lines(100, 200)).toEqual([])
  })

  it('reads nothing for an empty or inverted range', async () => {
    expect(await index.lines(40, 40)).toEqual([])
    expect(await index.lines(40, 10)).toEqual([])
  })

  it('reads blank lines as empty text', async () => {
    const blanks = await indexOf(fileOf('blanks.txt', 'a\n\n\nb\n'))
    expect(await blanks.lines(0, 4)).toEqual(['a', '', '', 'b'])
  })
})
