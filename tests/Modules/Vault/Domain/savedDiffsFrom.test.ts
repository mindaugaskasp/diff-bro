import { describe, expect, it } from 'vitest'
import { savedDiffsFrom } from '../../../../src/Modules/Vault/Domain/savedDiffsFrom'

const sealed = { id: 'd1', createdAt: 5, expiresAt: null, iv: 'AAAA', ['data']: 'BBBB' }
const diffsIn = (entry: object): unknown[] => savedDiffsFrom({ entries: [entry] }, 'Untitled')

const nameOf = (name: unknown): unknown =>
  savedDiffsFrom({ entries: [{ ...sealed, name }] }, 'Untitled')[0]?.name

describe('savedDiffsFrom', () => {
  it('reads a sealed diff with nothing else beside it as an untitled, unstarred one', () => {
    expect(diffsIn(sealed)).toEqual([
      {
        ...sealed,
        name: 'Untitled',
        from: null,
        order: Number.NaN,
        format: null,
        ['favorite']: false,
        tags: [],
        sharedTo: []
      }
    ])
  })

  it.each([
    ['no id', { id: undefined }],
    ['an id that is not text', { id: 7 }],
    ['no making', { createdAt: undefined }],
    ['a making that is not a number', { createdAt: '5' }],
    ['an expiry that is neither a number nor null', { expiresAt: 'never' }],
    ['no expiry at all', { expiresAt: undefined }],
    ['no nonce', { iv: undefined }],
    ['a nonce that is not text', { iv: 7 }],
    ['no ciphertext', { ['data']: undefined }],
    ['a ciphertext that is not text', { ['data']: ['BBBB'] }]
  ])('passes over an entry with %s: it could never be opened', (_what, change) => {
    expect(diffsIn({ ...sealed, ...change })).toEqual([])
    expect(savedDiffsFrom({ entries: [{ ...sealed, ...change }, sealed] }, 'x')).toHaveLength(1)
  })

  it('keeps a timed diff’s expiry, a sender, a format and a star as they are', () => {
    const kept = {
      ...sealed,
      expiresAt: 9,
      from: 'Ana',
      format: 'json',
      order: 3,
      ['favorite']: true
    }
    expect(diffsIn(kept)).toEqual([expect.objectContaining(kept)])
  })

  it('reads a sender, a format, an order or a star of the wrong kind as none', () => {
    const odd = { ...sealed, from: 7, format: ['json'], order: '3', ['favorite']: 'yes' }
    expect(diffsIn(odd)).toEqual([
      expect.objectContaining({ from: null, format: null, order: Number.NaN, ['favorite']: false })
    ])
  })

  it('shows a name that is not text as text, as far as it has any', () => {
    expect(nameOf('Mine')).toBe('Mine')
    expect(nameOf('')).toBe('')
    expect(nameOf(7)).toBe('7')
    expect(nameOf(true)).toBe('true')
    expect(nameOf(['a', 7, null])).toBe('a,7,')
    expect(nameOf({ title: 'x' })).toBe('Untitled')
    expect(nameOf(null)).toBe('Untitled')
  })

  it.each([null, undefined, 'text', 7, [], {}, { entries: null }, { entries: {} }, [sealed]])(
    'reads %j as no saved diffs',
    (stored) => {
      expect(savedDiffsFrom(stored, 'Untitled')).toEqual([])
    }
  )
})
