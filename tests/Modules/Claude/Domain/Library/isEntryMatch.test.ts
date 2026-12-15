import { describe, expect, it } from 'vitest'
import { isEntryMatch } from '../../../../../src/Modules/Claude/Domain/Library/isEntryMatch'

describe('isEntryMatch', () => {
  it('matches a part of the name in any case', () => {
    expect(isEntryMatch({ name: 'Deploy staging' }, { query: 'STAG' })).toBe(true)
    expect(isEntryMatch({ name: 'Deploy staging' }, { query: 'prod' })).toBe(false)
  })

  it('reads a number for a name as its digits', () => {
    expect(isEntryMatch({ name: 2024 }, { query: '202' })).toBe(true)
  })

  it('reads an entry with no usable name as nameless', () => {
    expect(isEntryMatch({ name: { first: 'x' } }, {})).toBe(true)
    expect(isEntryMatch({}, { query: 'x' })).toBe(false)
  })

  it('needs every tag asked for', () => {
    const entry = { name: 'Fix', tags: ['db', 'hot'] }
    expect(isEntryMatch(entry, { tags: ['db', 'hot'] })).toBe(true)
    expect(isEntryMatch(entry, { tags: ['db', 'cold'] })).toBe(false)
  })
})
