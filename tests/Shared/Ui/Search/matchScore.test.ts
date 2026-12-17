import { describe, expect, it } from 'vitest'
import { matchScore } from '../../../../src/Shared/Ui/Search/matchScore'
import { NO_MATCH } from '../../../../src/Shared/Ui/Search/noMatch'

const ROW = { name: 'Release notes', tags: ['Q3', 'draft'], lang: 'Markdown' }

describe('matchScore', () => {
  it.each([
    ['', 0],
    ['   ', 0],
    [null, 0],
    [undefined, 0],
    ['rel', 0],
    ['  RELEASE ', 0],
    ['notes', 1],
    ['q3', 2],
    ['raf', 2],
    ['mark', 3],
    ['down', 3],
    ['nothing', NO_MATCH]
  ])('scores the query %j as %i', (query, score) => {
    expect(matchScore(query, ROW)).toBe(score)
  })

  it('takes the strongest band a row answers in', () => {
    expect(matchScore('q', { name: 'query', tags: ['q3'], lang: 'sql' })).toBe(0)
    expect(matchScore('q', { name: 'a query', tags: ['q3'], lang: 'sql' })).toBe(1)
    expect(matchScore('q', { name: 'notes', tags: ['q3'], lang: 'sql' })).toBe(2)
    expect(matchScore('q', { name: 'notes', tags: [], lang: 'sql' })).toBe(3)
  })

  it('finds a row by an alias, in the band of a tag', () => {
    expect(matchScore('decode', { name: 'JWT', aliases: ['JWT Decode'] })).toBe(2)
    expect(matchScore('jwt decode', { name: 'JWT', tags: ['auth'], aliases: ['JWT Decode'] })).toBe(
      2
    )
    expect(matchScore('tester', { name: 'JWT', aliases: null })).toBe(NO_MATCH)
  })

  it('matches a number as its digits', () => {
    expect(matchScore(7, { name: '7 wonders' })).toBe(0)
    expect(matchScore('7', { name: 'route', tags: [77] })).toBe(2)
  })

  it.each([
    ['a row that is nothing', null],
    ['a row with no fields', {}],
    ['tags that are nothing', { name: 'x', tags: null }],
    ['fields that are no text', { name: { toString: (): string => 'query' }, tags: [{}], lang: [] }]
  ])('finds nothing in %s, and still scores an empty query', (...[, row]) => {
    expect(matchScore('query', row)).toBe(NO_MATCH)
    expect(matchScore('', row)).toBe(0)
  })
})
