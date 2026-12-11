import { describe, expect, it } from 'vitest'
import {
  MAX_MATCHES,
  MAX_SUBJECT,
  REGEX_FLAGS,
  type RegexOutcome,
  TIME_BUDGET_MS,
  replaceAll,
  runRegex
} from './subject'

const run = (pattern: string, subject: string, flags: readonly string[] = []): RegexOutcome =>
  runRegex({ pattern, flags }, subject)

const subjectOf = (outcome: RegexOutcome): string =>
  outcome.segments.map((segment) => segment.text).join('')

const textsOf = (outcome: RegexOutcome): string[] => outcome.matches.map((found) => found.text)

const plain = (text: string): { text: string; isMatch: boolean } => ({ text, isMatch: false })
const found = (text: string): { text: string; isMatch: boolean } => ({ text, isMatch: true })

describe('testing a pattern', () => {
  it('reports an invalid pattern the way JavaScript does, and still shows the subject', () => {
    const outcome = run('(unclosed', 'text')
    expect(outcome).toEqual({
      error: outcome.error,
      matches: [],
      segments: [plain('text')],
      isTruncated: false,
      isCapped: false
    })
    expect(outcome.error).toMatch(/Invalid regular expression/)
  })

  it('reports an invalid flag', () => {
    expect(run('a', 'a', ['q']).error).toMatch(/Invalid flags/)
  })

  it('matches nothing without a pattern', () => {
    expect(run('', 'empty pattern')).toEqual({
      matches: [],
      segments: [plain('empty pattern')],
      isTruncated: false,
      isCapped: false
    })
    expect(run('', '').segments).toEqual([])
    expect(run('(', '').segments).toEqual([])
  })

  it('stops at the match ceiling and says so', () => {
    const outcome = run('a', 'a'.repeat(MAX_MATCHES + 50))
    expect(outcome.matches).toHaveLength(MAX_MATCHES)
    expect(outcome.isCapped).toBe(true)
    expect(outcome.isTruncated).toBe(false)
    expect(outcome.segments.at(-1)).toEqual(plain('a'.repeat(50)))
    expect(subjectOf(outcome)).toHaveLength(MAX_MATCHES + 50)
  })

  it('is not capped by exactly as many matches as the ceiling', () => {
    const outcome = run('a', 'a'.repeat(MAX_MATCHES))
    expect(outcome.matches).toHaveLength(MAX_MATCHES)
    expect(outcome.isCapped).toBe(false)
  })

  it('gives up on a pattern that is too slow, and says so', () => {
    let clock = 0
    const outcome = runRegex({ pattern: 'a' }, 'aaaaaaaaaa', () => (clock += TIME_BUDGET_MS))
    expect(outcome.isTruncated).toBe(true)
    expect(outcome.isCapped).toBe(false)
    expect(textsOf(outcome)).toEqual(['a'])
    expect(outcome.segments).toEqual([found('a'), plain('aaaaaaaaa')])
  })

  it('keeps going while the clock is exactly at its budget, and stops one past it', () => {
    const ticks = [0, TIME_BUDGET_MS, TIME_BUDGET_MS + 1]
    const outcome = runRegex({ pattern: 'a' }, 'aaa', () => ticks.shift() ?? 0)
    expect(outcome.isTruncated).toBe(true)
    expect(textsOf(outcome)).toEqual(['a'])
    const steady = runRegex({ pattern: 'a' }, 'aaa', () => TIME_BUDGET_MS)
    expect(steady.isTruncated).toBe(false)
    expect(steady.matches).toHaveLength(3)
  })

  it('reads no further than the subject ceiling', () => {
    const outcome = run('b', `${'a'.repeat(MAX_SUBJECT)}b`)
    expect(outcome.matches).toEqual([])
    expect(subjectOf(outcome)).toHaveLength(MAX_SUBJECT)
    expect(replaceAll({ pattern: 'b' }, `${'a'.repeat(MAX_SUBJECT)}b`, 'c').output).toHaveLength(
      MAX_SUBJECT
    )
  })

  it('does not hang on a zero-width match', () => {
    const outcome = run('^', 'a\nb\nc', ['m'])
    expect(outcome.matches.map((match) => match.index)).toEqual([0, 2, 4])
    expect(outcome.segments).toEqual([plain('a\n'), plain('b\n'), plain('c')])
    expect(run('x*', 'ab').matches).toHaveLength(3)
  })

  it('finds every match, with where it is', () => {
    expect(run('\\d+', 'a1 b22 c333').matches).toEqual([
      { index: 1, text: '1', groups: [] },
      { index: 4, text: '22', groups: [] },
      { index: 8, text: '333', groups: [] }
    ])
  })

  it('splits the subject into matched and unmatched runs', () => {
    expect(run('b+', 'abba').segments).toEqual([plain('a'), found('bb'), plain('a')])
    expect(run('a', 'aba').segments).toEqual([found('a'), plain('b'), found('a')])
    expect(run('ab', 'abab').segments).toEqual([found('ab'), found('ab')])
    expect(run('x', 'no hit').segments).toEqual([plain('no hit')])
  })

  it.each([
    ['\\d+', 'a1 b22 c333'],
    ['^', 'two\nlines'],
    ['x', 'no matches here'],
    ['.*', 'greedy'],
    ['', 'empty pattern'],
    ['\\b', 'word edges here']
  ])('rebuilds the subject from the segments of %j', (pattern, subject) => {
    expect(subjectOf(run(pattern, subject))).toBe(subject)
  })

  it('honours the flags it is given, and is always global', () => {
    expect(run('ABC', 'abc').matches).toHaveLength(0)
    expect(run('ABC', 'abc', ['i']).matches).toHaveLength(1)
    expect(run('^b', 'a\nb', ['m']).matches).toHaveLength(1)
    expect(run('a.b', 'a\nb', ['s']).matches).toHaveLength(1)
    expect(run('a', 'aa', ['g']).matches).toHaveLength(2)
    expect(run('\\u{1F600}', '😀', ['u']).matches).toHaveLength(1)
    expect(run('a', 'ba', ['y']).matches).toHaveLength(0)
  })

  it('captures numbered and named groups, unmatched ones included', () => {
    expect(run('(?<year>\\d{4})-(\\d{2})(x)?', '2026-08').matches[0]?.groups).toEqual([
      { name: '1', text: '2026' },
      { name: '2', text: '08' },
      { name: '3', text: undefined },
      { name: 'year', text: '2026' }
    ])
  })

  it('offers the six flags', () => {
    expect(REGEX_FLAGS).toEqual(['g', 'i', 'm', 's', 'u', 'y'])
    expect(MAX_SUBJECT).toBe(200_000)
    expect(MAX_MATCHES).toBe(5000)
    expect(TIME_BUDGET_MS).toBe(250)
  })
})

describe('replacing every match', () => {
  it('reports an invalid pattern instead of throwing', () => {
    expect(replaceAll({ pattern: '(' }, 'x', 'y').error).toMatch(/Invalid regular expression/)
    expect(replaceAll({ pattern: '(' }, 'x', 'y').output).toBeUndefined()
  })

  it('is the identity when there is no pattern', () => {
    expect(replaceAll({ pattern: '' }, 'untouched', 'x')).toEqual({ output: 'untouched' })
  })

  it('substitutes numbered and named groups', () => {
    expect(replaceAll({ pattern: '(\\w+)@(\\w+)' }, 'me@here', '$2/$1')).toEqual({
      output: 'here/me'
    })
    expect(replaceAll({ pattern: '(?<n>\\d+)' }, 'x9', '[$<n>]').output).toBe('x[9]')
  })

  it('replaces every occurrence, under the flags given', () => {
    expect(replaceAll({ pattern: 'a' }, 'aAa', 'b').output).toBe('bAb')
    expect(replaceAll({ pattern: 'a', flags: ['i'] }, 'aAa', 'b').output).toBe('bbb')
    expect(replaceAll({ pattern: 'a' }, 'aaa', '').output).toBe('')
  })
})
