import { describe, expect, it } from 'vitest'
import { groupOf } from '../../../src/Shared/Kernel/groupOf'

function matchOf(pattern: RegExp, text: string): RegExpExecArray {
  const match = pattern.exec(text)
  if (!match) throw new Error(`${String(pattern)} does not match ${text}`)
  return match
}

describe('groupOf', () => {
  it('answers what a group captured', () => {
    expect(groupOf(matchOf(/(\w+)@(\w+)/, 'me@here'), 2)).toBe('here')
  })

  it('answers empty for a group that took no part in the match', () => {
    expect(groupOf(matchOf(/(a)|(b)/, 'b'), 1)).toBe('')
  })

  it('answers empty past the last group', () => {
    expect(groupOf(matchOf(/(a)/, 'a'), 5)).toBe('')
  })
})
