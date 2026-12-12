import { describe, expect, it } from 'vitest'
import { entriesOf, isSecretEntry, parsedStore } from './cryptSubject'

describe('reading a store file', () => {
  it('reads what the file holds', () => {
    expect(parsedStore('{"entries":[{"id":"a"}],"v":2}')).toEqual({ entries: [{ id: 'a' }], v: 2 })
  })

  it.each([
    ['no file', null],
    ['nothing', undefined],
    ['an empty file', ''],
    ['a file cut short', '{"entries":[{"id":'],
    ['a file that is not JSON', 'not json'],
    ['a file holding null', 'null']
  ])('reads %s as an empty store', (_what, raw) => {
    expect(parsedStore(raw)).toEqual({})
  })

  it('finds the entries of a store, and none where there is no list of them', () => {
    expect(entriesOf({ entries: [{ id: 'a' }, { id: 'b' }] })).toEqual([{ id: 'a' }, { id: 'b' }])
    for (const store of [{}, null, undefined, 'text', [], { entries: 'a' }, { entries: {} }]) {
      expect(entriesOf(store)).toEqual([])
    }
  })

  it('finds no entries in a file that is not a store', () => {
    expect(entriesOf(parsedStore('[{"id":"a"}]'))).toEqual([])
    expect(entriesOf(parsedStore('"entries"'))).toEqual([])
  })

  it('takes an entry for secret only when it says so outright', () => {
    expect(isSecretEntry({ id: 'a', secret: true })).toBe(true)
    for (const entry of [
      { secret: 'true' },
      { secret: 1 },
      { secret: false },
      {},
      null,
      undefined
    ]) {
      expect(isSecretEntry(entry)).toBe(false)
    }
  })
})
