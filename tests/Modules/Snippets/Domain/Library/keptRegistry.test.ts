import { describe, expect, it } from 'vitest'
import { keptRegistry } from '../../../../../src/Modules/Snippets/Domain/Library/keptRegistry'

describe('the tag registry a file held', () => {
  it('keeps a tag with a colour and a rank', () => {
    expect(keptRegistry({ ops: { color: '#e9687e', rank: 2 } })).toEqual({
      ops: { color: '#e9687e', rank: 2 }
    })
  })

  it('passes over a tag that is not a colour and a rank', () => {
    const stored = {
      word: 'red',
      empty: null,
      numbered: { color: 3, rank: 1 },
      unranked: { color: '#c18f00' }
    }
    expect(keptRegistry(stored)).toEqual({})
  })
})
