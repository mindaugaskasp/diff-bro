import { describe, expect, it } from 'vitest'
import { rankedMatches } from '../../../../src/Shared/Ui/Search/rankedMatches'

const ROWS = [
  { name: 'banana', tags: ['fruit'] },
  { name: 'a band', tags: [] },
  { name: 'cherry', tags: ['ban'] },
  { name: 'bandana', tags: [] },
  { name: 'plum', lang: 'bantu' }
]
const names = (rows: readonly { name: string }[]): string[] => rows.map((row) => row.name)

describe('rankedMatches', () => {
  it('puts the best band first and keeps the order it was given within a band', () => {
    expect(names(rankedMatches('ban', ROWS))).toEqual([
      'banana',
      'bandana',
      'a band',
      'cherry',
      'plum'
    ])
  })

  it('leaves out what the query does not find', () => {
    expect(names(rankedMatches('band', ROWS))).toEqual(['bandana', 'a band'])
    expect(rankedMatches('nothing', ROWS)).toEqual([])
  })

  it('keeps every row in order for an empty query', () => {
    expect(rankedMatches('', ROWS)).toEqual(ROWS)
  })

  it('hands back the rows themselves, in a list of its own', () => {
    const ranked = rankedMatches('', ROWS)
    expect(ranked[0]).toBe(ROWS[0])
    expect(ranked).not.toBe(ROWS)
    expect(names(ROWS)[0]).toBe('banana')
  })

  it.each([[null], [undefined], [[]]])('ranks nothing among %j', (rows) => {
    expect(rankedMatches('a', rows)).toEqual([])
  })
})
