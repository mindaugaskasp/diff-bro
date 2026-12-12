import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  ALGORITHMS,
  MAX_WINDOW_ROWS,
  batchOpener,
  decodedAs,
  decodedText,
  fileHashes,
  hashesOf,
  windowOf
} from './coreSubject'

const KNOWN = {
  md5: '900150983cd24fb0d6963f7d28e17f72',
  sha1: 'a9993e364706816aba3e25717850c26c9cd0d89d',
  sha256: 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
  crc32: '352441c2'
}

const COUNTS = { left: 1000, right: 50 }
const bytesOf = (...bytes: number[]): Buffer => Buffer.from(bytes)

describe('a window of lines, as a request states it', () => {
  it('is taken as asked when it lies inside the side it names', () => {
    expect(windowOf({ side: 'left', from: 10, to: 60 }, COUNTS)).toEqual({
      side: 'left',
      from: 10,
      to: 60
    })
    expect(windowOf({ side: 'right', from: 0, to: 50, extra: 'ignored' }, COUNTS)).toEqual({
      side: 'right',
      from: 0,
      to: 50
    })
  })

  it.each([
    [null],
    ['left'],
    [{ side: 'middle', from: 0, to: 1 }],
    [{ from: 0, to: 1 }],
    [{ side: 'left', from: -1, to: 1 }],
    [{ side: 'left', from: 0.5, to: 1 }],
    [{ side: 'left', from: '0', to: 1 }],
    [{ side: 'left', from: 0, to: Number.NaN }],
    [{ side: 'left', from: 0 }]
  ])('refuses %j as bad arguments', (asked) => {
    expect(windowOf(asked, COUNTS)).toEqual({ refusal: 'bad-args' })
  })

  it('refuses an empty or inverted range, and never clamps one that runs past the end', () => {
    expect(windowOf({ side: 'left', from: 5, to: 5 }, COUNTS)).toEqual({ refusal: 'bad-range' })
    expect(windowOf({ side: 'left', from: 6, to: 5 }, COUNTS)).toEqual({ refusal: 'bad-range' })
    expect(windowOf({ side: 'right', from: 40, to: 51 }, COUNTS)).toEqual({ refusal: 'bad-range' })
    expect(windowOf({ side: 'left', from: 40, to: 51 }, COUNTS)).toMatchObject({ to: 51 })
  })

  it('serves four hundred rows a request at most', () => {
    expect(MAX_WINDOW_ROWS).toBe(400)
    expect(windowOf({ side: 'left', from: 0, to: 400 }, COUNTS)).toMatchObject({ to: 400 })
    expect(windowOf({ side: 'left', from: 0, to: 401 }, COUNTS)).toEqual({ refusal: 'bad-range' })
  })
})

describe("decoding a file's bytes", () => {
  it('decodes UTF-8, and strips its byte order mark', () => {
    expect(decodedAs(Buffer.from('héllo wörld'), 'UTF-8')).toEqual({
      content: 'héllo wörld',
      encoding: 'UTF-8'
    })
    const marked = Buffer.concat([bytesOf(0xef, 0xbb, 0xbf), Buffer.from('hello')])
    expect(decodedAs(marked, 'UTF-8').content).toBe('hello')
  })

  it('decodes UTF-16 and the single-byte pages a detector names', () => {
    const wide = Buffer.concat([bytesOf(0xff, 0xfe), Buffer.from('hello', 'utf16le')])
    expect(decodedAs(wide, 'UTF-16LE')).toEqual({ content: 'hello', encoding: 'UTF-16LE' })
    expect(decodedAs(bytesOf(0x63, 0x61, 0x66, 0xe9), 'windows-1252').content).toBe('café')
    expect(decodedAs(bytesOf(0xf0, 0xf2, 0xe9, 0xf7, 0xe5, 0xf4), 'KOI8-R').content).toBe('ПРИВЕТ')
  })

  it('reads ISO-8859-1 as the Windows page a file of that age meant', () => {
    expect(decodedAs(bytesOf(0x93, 0x68, 0x69, 0x94), 'ISO-8859-1').content).toBe('“hi”')
  })

  it.each([['UTF-7'], ['not-an-encoding'], [null], ['']])(
    'falls back to UTF-8, and says so, for the label %j',
    (label) => {
      expect(decodedAs(Buffer.from('plain'), label)).toEqual({
        content: 'plain',
        encoding: 'UTF-8'
      })
    }
  )

  it('opens an empty file, and one with bytes that do not decode', () => {
    expect(decodedAs(Buffer.alloc(0), 'UTF-8')).toEqual({ content: '', encoding: 'UTF-8' })
    expect(decodedAs(bytesOf(0x68, 0x69, 0xff, 0xfe), 'UTF-8').content).toBe('hi��')
  })

  it('detects the encoding when it is not told one, and names the one it used', () => {
    expect(decodedText(Buffer.from('héllo, wörld — plain enough'))).toEqual({
      content: 'héllo, wörld — plain enough',
      encoding: 'UTF-8'
    })
    expect(decodedText(Buffer.alloc(0))).toEqual({ content: '', encoding: 'ASCII' })
    const wide = Buffer.concat([bytesOf(0xff, 0xfe), Buffer.from('hello there', 'utf16le')])
    expect(decodedText(wide)).toEqual({ content: 'hello there', encoding: 'UTF-16LE' })
  })
})

describe('files opened together', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('are delivered as one batch once none has arrived for the span', () => {
    const delivered: string[][] = []
    const open = batchOpener((paths) => void delivered.push(paths), 100)
    open('/a')
    vi.advanceTimersByTime(99)
    open('/b')
    vi.advanceTimersByTime(99)
    expect(delivered).toEqual([])
    vi.advanceTimersByTime(1)
    expect(delivered).toEqual([['/a', '/b']])
  })

  it('start a new batch after one was delivered', () => {
    const delivered: string[][] = []
    const open = batchOpener((paths) => void delivered.push(paths), 100)
    open('/a')
    vi.advanceTimersByTime(100)
    open('/b')
    vi.advanceTimersByTime(100)
    expect(delivered).toEqual([['/a'], ['/b']])
  })
})

describe('checksums', () => {
  it('are the four digests a download page still publishes, and a CRC', () => {
    expect(ALGORITHMS).toEqual(['md5', 'sha1', 'sha256', 'sha512'])
    const hashes = hashesOf(Buffer.from('abc'))
    expect(hashes).toMatchObject(KNOWN)
    expect(hashes['sha512']).toMatch(/^ddaf35a193617aba[0-9a-f]{112}$/u)
    expect(Object.keys(hashes).toSorted()).toEqual(['crc32', 'md5', 'sha1', 'sha256', 'sha512'])
  })

  it('pad a CRC to eight digits', () => {
    expect(hashesOf(Buffer.alloc(0))['crc32']).toBe('00000000')
  })

  it('are the same for a file read as a stream, however large', async () => {
    const folder = mkdtempSync(join(tmpdir(), 'diffbro-hash-'))
    const path = join(folder, 'big.bin')
    const bytes = Buffer.alloc(300_000, 'diffbro')
    writeFileSync(path, bytes)
    expect(await fileHashes(path)).toEqual(hashesOf(bytes))
    writeFileSync(path, 'abc')
    expect(await fileHashes(path)).toMatchObject(KNOWN)
    await expect(fileHashes(join(folder, 'gone.bin'))).rejects.toThrow(/ENOENT/u)
    rmSync(folder, { recursive: true, force: true })
  })
})
