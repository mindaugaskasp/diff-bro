import { describe, expect, it } from 'vitest'
import { scopeCounts } from '../../../../../src/Modules/Snippets/Domain/Tag/scopeCounts'
import { scopeOptions } from '../../../../../src/Modules/Snippets/Domain/Tag/scopeOptions'

const countsOf = (tagSets: readonly (readonly string[])[]): Record<string, number> =>
  Object.fromEntries(scopeCounts(tagSets))

describe('how many items sit under each # scope', () => {
  it('counts the items carrying a tag', () => {
    expect(countsOf([['home'], ['home'], ['work']])).toEqual({ home: 2, work: 1 })
  })

  it('counts a nested tag under each of its parents too', () => {
    expect(countsOf([['infra/prod'], ['infra/dev'], ['infra']])).toEqual({
      infra: 3,
      'infra/prod': 1,
      'infra/dev': 1
    })
  })

  it('counts an item with several tags once under each, and once under a shared parent', () => {
    expect(countsOf([['infra/prod', 'infra/dev', 'home']])).toEqual({
      infra: 1,
      'infra/prod': 1,
      'infra/dev': 1,
      home: 1
    })
  })

  it('reads a path the way the sections do: trimmed, and no deeper than they nest', () => {
    expect(countsOf([[' a / b /c/d'], ['a//b']])).toEqual({ a: 2, 'a/b': 2, 'a/b/c': 1 })
  })

  it('has no entry for a tag nothing carries, and none for an untagged item', () => {
    const counts = scopeCounts([[], ['home']])
    expect(counts.has('work')).toBe(false)
    expect([...counts]).toEqual([['home', 1]])
    expect(countsOf([])).toEqual({})
  })

  it('has a count above zero for every scope the # list offers', () => {
    const tagSets = [['infra/prod', 'home'], ['infra/dev'], []]
    const counts = scopeCounts(tagSets)
    for (const scope of scopeOptions(tagSets.flat(), ''))
      expect(counts.get(scope)).toBeGreaterThan(0)
  })
})
