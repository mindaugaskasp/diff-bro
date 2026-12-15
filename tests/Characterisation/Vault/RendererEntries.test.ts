import { describe, expect, it } from 'vitest'
import { UNTITLED, diffFormatTag, entriesFrom, ttlOptions } from './rendererSubject'

const fileOf = (entries: unknown): string => JSON.stringify({ entries })
const kept = { id: 'd1', name: 'Mine', createdAt: 1, expiresAt: null, iv: 'x', ['data']: 'y' }

describe('a store file that is not what it should be', () => {
  it.each([
    ['no file', null],
    ['an empty file', ''],
    ['a file that is not JSON', 'not json'],
    ['a file cut short', '{"entries":[{"id":"d1"'],
    ['a bare list, from before entries had a wrapper', JSON.stringify([kept])],
    ['a file with no entries', '{}'],
    ['entries that are not a list', '{"entries":{"d1":{}}}'],
    ['a file holding null', 'null']
  ])('reads %s as no saved diffs', (_what, text) => {
    expect(entriesFrom(text)).toEqual([])
  })

  it('passes over an entry that is not a record, and keeps the rest', () => {
    const read = entriesFrom(fileOf([null, kept, 'text', 7, { ...kept, id: 'd2' }]))
    expect(read.map((entry) => entry.id)).toEqual(['d1', 'd2'])
  })

  it('gives a diff with no name the name of an untitled one', () => {
    expect(entriesFrom(fileOf([{ ...kept, name: undefined }]))[0]?.name).toBe(UNTITLED)
    expect(entriesFrom(fileOf([{ ...kept, name: null }]))[0]?.name).toBe(UNTITLED)
  })

  it('reads a name that is not text as text', () => {
    expect(entriesFrom(fileOf([{ ...kept, name: 7 }]))[0]?.name).toBe('7')
    expect(entriesFrom(fileOf([{ ...kept, name: ['a', 'b'] }]))[0]?.name).toBe('a,b')
  })

  it('reads tags that are not a list as none, and drops a tag that is not text', () => {
    expect(entriesFrom(fileOf([{ ...kept, tags: 'work' }]))[0]?.tags).toEqual([])
    expect(entriesFrom(fileOf([{ ...kept }]))[0]?.tags).toEqual([])
    expect(entriesFrom(fileOf([{ ...kept, tags: ['work', 7, null, 'wip'] }]))[0]?.tags).toEqual([
      'work',
      'wip'
    ])
  })

  it('keeps of a share record only a fingerprint that is text, and a time that is a number', () => {
    const sharedTo = [
      { fp: 'aa', at: 5 },
      { fp: 'bb', at: 'soon' },
      { fp: 'cc' },
      { fp: '', at: 5 },
      { fp: 7, at: 5 },
      { at: 5 },
      null,
      'dd'
    ]
    expect(entriesFrom(fileOf([{ ...kept, sharedTo }]))[0]?.sharedTo).toEqual([
      { fp: 'aa', at: 5 },
      { fp: 'bb', at: 0 },
      { fp: 'cc', at: 0 }
    ])
    expect(entriesFrom(fileOf([{ ...kept, sharedTo: 'aa' }]))[0]?.sharedTo).toEqual([])
  })
})

describe('reading a store file', () => {
  it('reads each saved diff with what its row shows', () => {
    const entry = {
      ...kept,
      expiresAt: 9000,
      from: 'Ana',
      order: 2,
      format: 'json',
      favorite: true,
      tags: ['work'],
      sharedTo: [{ fp: 'aa', at: 5 }]
    }
    expect(entriesFrom(fileOf([entry, kept]))).toEqual([
      {
        id: 'd1',
        name: 'Mine',
        createdAt: 1,
        expiresAt: 9000,
        from: 'Ana',
        order: 2,
        format: 'json',
        isFavorite: true,
        tags: ['work'],
        sharedTo: [{ fp: 'aa', at: 5 }]
      },
      expect.objectContaining({ id: 'd1', isFavorite: false, tags: [], sharedTo: [] })
    ])
  })
})

const filesNamed = (left: string | null, right: string | null): unknown => ({
  mode: 'file',
  left: left === null ? null : { name: left },
  right: right === null ? null : { name: right }
})

describe('the format a row’s icon is drawn from', () => {
  it('is the left file’s extension, in lower case', () => {
    expect(diffFormatTag(filesNamed('config.json', 'other.yaml'))).toBe('json')
    expect(diffFormatTag(filesNamed('Config.JSON', null))).toBe('json')
    expect(diffFormatTag(filesNamed('archive.tar.gz', null))).toBe('gz')
  })

  it('is the right file’s when the left has none', () => {
    expect(diffFormatTag(filesNamed('Makefile', 'rules.mk'))).toBe('mk')
    expect(diffFormatTag(filesNamed(null, 'b.csv'))).toBe('csv')
  })

  it.each([
    ['yml', 'yaml'],
    ['htm', 'html'],
    ['md', 'markdown'],
    ['xlsx', 'excel']
  ])('reads .%s as %s', (extension, format) => {
    expect(diffFormatTag(filesNamed(`file.${extension}`, null))).toBe(format)
  })

  it('is none for plain text, a file with no extension, and a diff with no files', () => {
    expect(diffFormatTag(filesNamed('notes.txt', 'notes.txt'))).toBeNull()
    expect(diffFormatTag(filesNamed('notes.text', null))).toBeNull()
    expect(diffFormatTag(filesNamed('Makefile', 'LICENSE'))).toBeNull()
    expect(diffFormatTag({ mode: 'paste', pasteLeft: 'a.json' })).toBeNull()
    expect(diffFormatTag(null)).toBeNull()
    expect(diffFormatTag(undefined)).toBeNull()
  })

  it('is not a name every object inherits', () => {
    expect(diffFormatTag(filesNamed('a.constructor', null))).toBe('constructor')
    expect(diffFormatTag(filesNamed('a.toString', null))).toBe('tostring')
  })
})

describe('how long a saved diff may be kept for', () => {
  it('is offered as six lengths, a week the longest', () => {
    expect(ttlOptions()).toEqual([
      { label: '1 hour', hours: 1 },
      { label: '8 hours', hours: 8 },
      { label: '24 hours', hours: 24 },
      { label: '2 days', hours: 48 },
      { label: '3 days', hours: 72 },
      { label: '1 week', hours: 168 }
    ])
  })
})
