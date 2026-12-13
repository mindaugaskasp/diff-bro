import { describe, expect, it } from 'vitest'
import { arrivalOf } from '../../../../src/Modules/Vault/Renderer/arrivalOf'

describe('arrivalOf', () => {
  it('takes a well-formed opened diff as it is', () => {
    const entry = { name: 'one', snapshot: { a: 1 }, createdAt: 5, expiresAt: 9, tags: ['x'] }
    expect(arrivalOf({ entry, from: 'Ana' })).toEqual({
      name: 'one',
      payload: { a: 1 },
      createdAt: 5,
      expiresAt: 9,
      tags: ['x'],
      from: 'Ana'
    })
  })

  it('reads an entry that is not an object as one with nothing in it', () => {
    expect(arrivalOf({ entry: 'junk' })).toEqual({
      name: '',
      payload: undefined,
      createdAt: Number.NaN,
      expiresAt: null,
      tags: [],
      from: null
    })
  })

  it('drops each field that is not the type it claims', () => {
    const entry = { name: 7, snapshot: null, createdAt: '5', expiresAt: '9', tags: 'x' }
    expect(arrivalOf({ entry, from: 42 })).toEqual({
      name: '',
      payload: null,
      createdAt: 5,
      expiresAt: null,
      tags: [],
      from: null
    })
  })
})
