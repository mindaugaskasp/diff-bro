import { describe, expect, it } from 'vitest'
import { RegexWalkBuilder } from '../../../../../src/Modules/TextTools/Domain/Regex/RegexWalkBuilder'

function matchesIn(pattern: RegExp, subject: string): RegExpExecArray[] {
  return [...subject.matchAll(pattern)]
}

describe('RegexWalkBuilder', () => {
  it('builds one unmatched segment from a subject nothing was taken from', () => {
    const builder = new RegexWalkBuilder('plain')
    expect(builder.matchCount).toBe(0)
    expect(builder.build()).toEqual({
      matches: [],
      segments: [{ text: 'plain', isMatch: false }]
    })
  })

  it('builds no segment from an empty subject', () => {
    expect(new RegexWalkBuilder('').build()).toEqual({ matches: [], segments: [] })
  })

  it('folds each match into the split of the subject', () => {
    const builder = new RegexWalkBuilder('a1b22')
    for (const match of matchesIn(/\d+/g, 'a1b22')) builder.take(match)
    expect(builder.matchCount).toBe(2)
    expect(builder.build()).toEqual({
      matches: [
        { index: 1, text: '1', groups: [] },
        { index: 3, text: '22', groups: [] }
      ],
      segments: [
        { text: 'a', isMatch: false },
        { text: '1', isMatch: true },
        { text: 'b', isMatch: false },
        { text: '22', isMatch: true }
      ]
    })
  })

  it('counts a zero-width match without adding a segment for it', () => {
    const builder = new RegexWalkBuilder('ab')
    for (const match of matchesIn(/(?=b)/g, 'ab')) builder.take(match)
    expect(builder.matchCount).toBe(1)
    expect(builder.build().segments).toEqual([
      { text: 'a', isMatch: false },
      { text: 'b', isMatch: false }
    ])
  })

  it('names numbered groups before named ones', () => {
    const builder = new RegexWalkBuilder('k=v')
    for (const match of matchesIn(/(?<key>\w)=(\w)(!)?/g, 'k=v')) builder.take(match)
    expect(builder.build().matches[0]?.groups).toEqual([
      { name: '1', text: 'k' },
      { name: '2', text: 'v' },
      { name: '3', text: undefined },
      { name: 'key', text: 'k' }
    ])
  })
})
