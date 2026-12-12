import { describe, expect, it } from 'vitest'
import {
  type Entry,
  MAX_MERGE_BYTES,
  conflictTally,
  entriesOf,
  entryOf,
  hasConflictMarkers,
  isBinary,
  isRepoRelative,
  pickedEntry
} from './runSubject'

const bytes = (text: string): Uint8Array => Buffer.from(text)
const CONFLICT = 'top\n<<<<<<< HEAD\nours\n=======\ntheirs\n>>>>>>> feature\nbottom\n'
const TWO = `${CONFLICT}${CONFLICT}`

describe('what a merge refuses before a window sees it', () => {
  it('decodes at most thirty-two megabytes', () => {
    expect(MAX_MERGE_BYTES).toBe(32 * 1024 * 1024)
  })

  it('calls bytes binary for a NUL in their first eight kilobytes', () => {
    expect(isBinary(bytes('plain text\n'))).toBe(false)
    expect(isBinary(Uint8Array.from([0x41, 0x00, 0x42]))).toBe(true)
    const late = new Uint8Array(8193).fill(0x41)
    late[8191] = 0
    expect(isBinary(late)).toBe(true)
    late[8191] = 0x41
    late[8192] = 0
    expect(isBinary(late)).toBe(false)
    expect(isBinary(new Uint8Array(0))).toBe(false)
  })

  it.each([
    [CONFLICT, true],
    ['<<<<<<< HEAD\n', true],
    ['<<<<<<<\nours\n', true],
    ['a\n<<<<<<<', true],
    ['no markers here\n', false],
    [' <<<<<<< indented\n', false],
    ['<<<<<<<HEAD\n', false],
    ['<<<<<< six\n', false],
    ['<<<<<<<< eight\n', false],
    ['=======\n>>>>>>> feature\n', false],
    ['', false],
    [null, false],
    [undefined, false]
  ])('says whether %j holds a conflict', (text, isExpected) => {
    expect(hasConflictMarkers(text)).toBe(isExpected)
  })

  it.each([
    [CONFLICT, 1],
    [TWO, 2],
    ['<<<<<<<\n<<<<<<< a\n', 2],
    ['none\n', 0],
    ['', 0],
    [null, 0]
  ])('counts the regions of %j as %i', (text, tally) => {
    expect(conflictTally(text)).toBe(tally)
  })
})

describe('a path git names inside a repository', () => {
  it.each([['a.txt'], ['src/deep/a.txt'], ['src\\win\\a.txt'], ['spaced name.txt'], ['.hidden']])(
    'takes %s',
    (path) => {
      expect(isRepoRelative(path)).toBe(true)
    }
  )

  it.each([
    [''],
    ['/abs/a.txt'],
    ['-option'],
    ['../out'],
    ['a/../b'],
    ['a\\..\\b'],
    ['a//b'],
    ['a/'],
    [null],
    [undefined],
    [7]
  ])('refuses %j', (path) => {
    expect(isRepoRelative(path)).toBe(false)
  })
})

describe('a row of the list', () => {
  it('is open while its working copy holds regions, and counts them', () => {
    expect(entryOf('src/deep/a.txt', { bytes: bytes(TWO) })).toEqual({
      rel: 'src/deep/a.txt',
      name: 'a.txt',
      dir: 'src/deep',
      tally: 2,
      state: 'open'
    })
    expect(entryOf('a.txt', { bytes: bytes(CONFLICT) })).toMatchObject({ dir: '', tally: 1 })
  })

  it.each([
    ['cannot be read', { bytes: null }],
    ['is binary', { bytes: Uint8Array.from([0x3c, 0x00, 0x3c]) }],
    ['holds no markers', { bytes: bytes('resolved by hand\n') }],
    ['is past the ceiling by its size', { bytes: bytes(CONFLICT), size: MAX_MERGE_BYTES + 1 }]
  ])('is still a row, blocked, when its file %s', (...[, read]) => {
    expect(entryOf('dir/a.bin', read)).toEqual({
      rel: 'dir/a.bin',
      name: 'a.bin',
      dir: 'dir',
      tally: 0,
      state: 'blocked'
    })
  })

  it('is open at the ceiling exactly', () => {
    const read = { bytes: bytes(CONFLICT), size: MAX_MERGE_BYTES }
    expect(entryOf('a.txt', read)).toMatchObject({ state: 'open' })
  })

  it.each([['../out.txt'], ['/abs.txt'], [''], [null]])('is no row for the path %j', (rel) => {
    expect(entryOf(rel, { bytes: bytes(CONFLICT) })).toBeNull()
  })
})

describe('the list', () => {
  const files: Record<string, Uint8Array | null> = {
    'b.txt': bytes(CONFLICT),
    'a.txt': bytes(TWO),
    'img.png': Uint8Array.from([0x89, 0x00]),
    'gone.txt': null
  }
  const bytesAt = (rel: string): { bytes: Uint8Array | null } => ({ bytes: files[rel] ?? null })

  it("keeps git's own order, and every file git calls unmerged", () => {
    const entries = entriesOf(['b.txt', 'a.txt', 'img.png', 'gone.txt'], bytesAt)
    expect(entries.map(({ rel, state, tally }) => [rel, state, tally])).toEqual([
      ['b.txt', 'open', 1],
      ['a.txt', 'open', 2],
      ['img.png', 'blocked', 0],
      ['gone.txt', 'blocked', 0]
    ])
  })

  it('leaves out a path that could leave the repository', () => {
    expect(entriesOf(['a.txt', '../out.txt', '-x'], bytesAt).map((entry) => entry.rel)).toEqual([
      'a.txt'
    ])
  })

  it('shows what was already answered as done, with nothing left to count', () => {
    const entries = entriesOf(['a.txt', 'b.txt', 'img.png'], bytesAt, new Set(['a.txt', 'img.png']))
    expect(entries.map(({ rel, state, tally }) => [rel, state, tally])).toEqual([
      ['a.txt', 'done', 0],
      ['b.txt', 'open', 1],
      ['img.png', 'done', 0]
    ])
  })

  it('is empty for no paths', () => {
    expect(entriesOf([], bytesAt)).toEqual([])
  })
})

describe('the row a window names', () => {
  const entries: Entry[] = [
    { rel: 'a.txt', name: 'a.txt', dir: '', tally: 1, state: 'open' },
    { rel: 'b.txt', name: 'b.txt', dir: '', tally: 1, state: 'open' }
  ]

  it('is found by its index', () => {
    expect(pickedEntry(entries, 0)).toBe(entries[0])
    expect(pickedEntry(entries, 1)).toBe(entries[1])
  })

  it.each([[-1], [2], [0.5], ['0'], [null], [undefined], [Number.NaN], ['a.txt']])(
    "is none for %j: an index is a window's only say in which file is written",
    (index) => {
      expect(pickedEntry(entries, index)).toBeNull()
    }
  )
})
