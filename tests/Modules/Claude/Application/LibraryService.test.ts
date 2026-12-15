import { describe, expect, it } from 'vitest'
import { LibraryService } from '../../../../src/Modules/Claude/Application/LibraryService'
import { KEY, libraryOf } from '../fakes'

const SNIPPETS = [
  {
    id: 's1',
    name: 'Prod schema',
    language: 'auto',
    detected: 'sql',
    tags: ['db'],
    createdAt: 1,
    sealed: 'select 1'
  },
  { id: 's2', name: 'Token', language: 'plaintext', secret: true, createdAt: 2, sealed: 'hunter2' }
]
const PASTED = JSON.stringify({
  mode: 'paste',
  pasteLeft: 'a',
  pasteRight: 'b',
  pasteLeftName: 'old'
})
const DIFFS = [
  { id: 'd1', name: 'Mine', expiresAt: null, from: null, createdAt: 1, sealed: PASTED },
  { id: 'd2', name: 'Theirs', expiresAt: null, from: 'fp', createdAt: 1, sealed: PASTED },
  { id: 'd3', name: 'Gone', expiresAt: 50, from: null, createdAt: 1, sealed: PASTED },
  { id: 'd4', name: 'Broken', expiresAt: 500, from: null, createdAt: 1, sealed: '{ nope' }
]

const library = new LibraryService(libraryOf(SNIPPETS, DIFFS))

describe('LibraryService', () => {
  it('never shows a secret snippet, in a row or by its id', () => {
    expect(library.snippetRows()).toEqual([
      { id: 's1', name: 'Prod schema', language: 'sql', tags: ['db'], updatedAt: 1 }
    ])
    expect(library.snippet(KEY, 's2')).toBeNull()
    expect(library.snippet(KEY, 's1')).toEqual({ name: 'Prod schema', content: 'select 1' })
  })

  it('filters rows by a part of the name and by every tag', () => {
    expect(library.snippetRows({ query: 'PROD' })).toHaveLength(1)
    expect(library.snippetRows({ query: 'prod', tags: ['db', 'x'] })).toEqual([])
  })

  it('never shows a diff someone sent, or one past its expiry', () => {
    expect(library.diffRows(100).map((row) => row['id'])).toEqual(['d1', 'd4'])
    expect(library.diff(KEY, 'd2', 100)).toBeNull()
    expect(library.diff(KEY, 'd3', 100)).toBeNull()
    expect(library.diffRows(600).map((row) => row['id'])).toEqual(['d1'])
  })

  it('opens a diff as its two sides, and nothing for one that does not parse', () => {
    expect(library.diff(KEY, 'd1', 100)).toEqual({
      name: 'Mine',
      sides: { left: { name: 'old', text: 'a' }, right: { name: '', text: 'b' } }
    })
    expect(library.diff(KEY, 'd4', 100)).toBeNull()
  })

  it('opens nothing under another key', () => {
    expect(library.snippet(new Uint8Array(3), 's1')).toBeNull()
    expect(library.diff(new Uint8Array(3), 'd1', 100)).toBeNull()
  })

  it('reads a missing or corrupt store as empty', () => {
    const empty = new LibraryService({
      ...libraryOf([]),
      snippetsText: (): null => null,
      vaultText: (): string => '{ nope'
    })
    expect(empty.snippetRows()).toEqual([])
    expect(empty.diffRows(1)).toEqual([])
  })
})
