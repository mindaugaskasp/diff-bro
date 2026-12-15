import { describe, expect, it } from 'vitest'
import { completeLine, completionFor, indexableNames, matchingNames, namesFrom } from './subject'

const NAMES = ['Deploy — dev', 'Deploy — staging', 'deploy notes', 'Prod schema']

describe('the names worth completing against', () => {
  // A secret's name hints at what it is; offering it inside another snippet
  // leaks intent nobody asked for.
  it('leave out every secret snippet', () => {
    expect(
      indexableNames([
        { name: 'API token', secret: true },
        { name: 'Prod schema' },
        { name: 'Kept', secret: false },
        { name: 'Odd', secret: 'yes' }
      ])
    ).toEqual(['Prod schema', 'Kept', 'Odd'])
  })

  // One of the two surfaces completing against them is a terminal, where a
  // control character is a command and not text.
  it('strip control characters out of a name, whoever sent it', () => {
    expect(
      indexableNames([{ name: 'a\u001b[31mred\u0007\u0000' }, { name: '\u009bx\ty\n' }])
    ).toEqual(['a[31mred', 'xy'])
  })

  it('leave out empty names, repeats and what is not an entry', () => {
    expect(
      indexableNames([
        { name: '  A  ' },
        { name: 'A' },
        { name: '' },
        { name: '   ' },
        {},
        null,
        42,
        { name: 7 }
      ])
    ).toEqual(['A', '7'])
    expect(indexableNames(null)).toEqual([])
    expect(indexableNames(undefined)).toEqual([])
  })

  it('are read from the store file as it sits on disk, or not at all', () => {
    expect(
      namesFrom(JSON.stringify({ entries: [{ name: 'A' }, { name: 'B', secret: true }] }))
    ).toEqual(['A'])
    for (const raw of [null, '', 'not json', 'null', '{}', '{"entries":7}', '[]']) {
      expect(namesFrom(raw)).toEqual([])
    }
  })
})

describe('the names a typed text could grow into', () => {
  it('are none for nothing typed, or for text carrying a template token', () => {
    for (const typed of ['', '   ', null, undefined, 'Deploy {{today}}', '{{']) {
      expect(matchingNames(typed, NAMES)).toEqual([])
    }
    expect(matchingNames('Dep', null)).toEqual([])
  })

  // Typing a name in full is finishing it, not starting a longer one.
  it('are none once a stored name was typed in full, in any case', () => {
    expect(matchingNames('prod schema', [...NAMES, 'Prod schema v2'])).toEqual([])
    expect(matchingNames('Deploy notes', NAMES)).toEqual([])
  })

  it('never include a stored name that carries a template token', () => {
    expect(matchingNames('Rel', ['Release {{today}}', 'Release notes'])).toEqual(['Release notes'])
  })

  it('are every longer name that starts with it, whatever the case, trimmed', () => {
    expect(matchingNames('dep', NAMES)).toEqual([
      'Deploy — dev',
      'Deploy — staging',
      'deploy notes'
    ])
    expect(matchingNames('Deploy — ', NAMES)).toEqual(['Deploy — dev', 'Deploy — staging'])
    expect(matchingNames('P', ['  Prod schema  ', null, 7])).toEqual(['Prod schema'])
    expect(matchingNames('x', NAMES)).toEqual([])
  })
})

describe('the completion shown after the caret', () => {
  it('is nothing when nothing matches', () => {
    expect(completionFor('x', NAMES)).toBe('')
    expect(completionFor('', NAMES)).toBe('')
    expect(completionFor('Prod schema', NAMES)).toBe('')
  })

  // Completing past where the library stops agreeing would guess.
  it('goes as far as every match agrees, and no further', () => {
    expect(completionFor('Deploy —', NAMES)).toBe(' ')
    expect(completionFor('Deploy — s', NAMES)).toBe('taging')
    expect(completionFor('Pr', NAMES)).toBe('od schema')
    expect(completionFor('De', ['Deploy', 'Debug'])).toBe('')
    expect(completionFor('De', ['Deploy', 'Deploy now'])).toBe('ploy')
  })

  it('continues what was typed, in the casing of a stored name that agrees with it', () => {
    expect(completionFor('dep', ['Deploy — dev', 'deploy notes'])).toBe('loy ')
    expect(completionFor('dep', ['Deploy — dev', 'deploy notes']).startsWith('loy')).toBe(true)
    expect(completionFor('deploy n', NAMES)).toBe('otes')
    expect(completionFor('dep', ['DepLOY a', 'depLoy b'])).toBe('Loy ')
    expect(completionFor('Dep', ['depLoy b', 'DepLOY a'])).toBe('LOY ')
    expect(completionFor('DEPLOY N', NAMES)).toBe('otes')
  })

  it('is handed to readline as the hits and the line they complete', () => {
    expect(completeLine(NAMES, 'Deploy — ')).toEqual([
      ['Deploy — dev', 'Deploy — staging'],
      'Deploy — '
    ])
    expect(completeLine(NAMES, 'x')).toEqual([[], 'x'])
  })
})
