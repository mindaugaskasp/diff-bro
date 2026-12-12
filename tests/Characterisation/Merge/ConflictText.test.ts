import { describe, expect, it } from 'vitest'
import {
  type Parsed,
  openingSpans,
  parsedFile,
  regionCount,
  sidesOf,
  withoutProse
} from './textSubject'

const FILE = 'head\n<<<<<<< HEAD\nours\n=======\ntheirs\n>>>>>>> feature\ntail\n'
const DIFF3 = 'a\n<<<<<<< HEAD\nours\n||||||| base\nwas\n=======\ntheirs\n>>>>>>> feature\nb\n'
const TWO = `${FILE}mid\n<<<<<<< HEAD\no1\no2\n=======\n>>>>>>> feature\nend`

const parsedOrThrow = (text: string): Parsed => {
  const parsed = parsedFile(text)
  if (parsed === null) throw new Error('unreadable')
  return parsed
}

describe('a conflicted file, read', () => {
  it('is stable text and regions, each with both sides and its labels', () => {
    expect(parsedOrThrow(FILE).segments).toEqual([
      { kind: 'stable', lines: ['head'] },
      {
        kind: 'conflict',
        startLine: 2,
        endLine: 6,
        oursLabel: 'HEAD',
        theirsLabel: 'feature',
        ours: ['ours'],
        theirs: ['theirs'],
        ancestor: null
      },
      { kind: 'stable', lines: ['tail'] }
    ])
  })

  it('carries the ancestor a diff3 conflict shows', () => {
    expect(parsedOrThrow(DIFF3).segments[1]).toMatchObject({
      ours: ['ours'],
      theirs: ['theirs'],
      ancestor: ['was']
    })
  })

  it('reads a side that is empty, and markers with no label', () => {
    const parsed = parsedOrThrow('<<<<<<<\n=======\nonly theirs\n>>>>>>>\n')
    expect(parsed.segments).toEqual([
      {
        kind: 'conflict',
        startLine: 1,
        endLine: 4,
        oursLabel: '',
        theirsLabel: '',
        ours: [],
        theirs: ['only theirs'],
        ancestor: null
      }
    ])
  })

  it('has no empty run before a file that opens on a conflict, or between two', () => {
    const parsed = parsedOrThrow(
      '<<<<<<< a\n1\n=======\n2\n>>>>>>> b\n<<<<<<< a\n3\n=======\n4\n>>>>>>> b\n'
    )
    expect(parsed.segments.map((segment) => segment.kind)).toEqual(['conflict', 'conflict'])
  })

  it.each([
    ['<<<<<<<HEAD\nnot a marker\n'],
    [' <<<<<<< HEAD\nindented\n'],
    ['<<<<<<<< eight\n'],
    ['plain\ntext\n'],
    ['']
  ])('reads %j as text with no region', (text) => {
    expect(regionCount(parsedFile(text))).toBe(0)
  })

  it.each([
    ['head\n<<<<<<< HEAD\nours\n=======\ntheirs\n'],
    ['<<<<<<< HEAD\nours\n'],
    [`${FILE}<<<<<<< HEAD\nunclosed\n`]
  ])('does not guess at %j, whose markers do not close', (text) => {
    expect(parsedFile(text)).toBeNull()
  })

  it('reads nothing as an empty file', () => {
    expect(parsedFile(null)?.segments).toEqual([{ kind: 'stable', lines: [''] }])
    expect(parsedFile(undefined)?.segments).toEqual([{ kind: 'stable', lines: [''] }])
  })

  it('finds the markers git writes with LF in a CRLF file', () => {
    const mixed = 'head\r\n<<<<<<< HEAD\nours\r\n=======\ntheirs\r\n>>>>>>> feature\ntail\r\n'
    const parsed = parsedOrThrow(mixed)
    expect(parsed.segments[1]).toMatchObject({ ours: ['ours'], theirs: ['theirs'] })
    expect(sidesOf(parsed).theirs).toBe('head\r\ntheirs\r\ntail\r\n')
  })

  it('reads a marker that ends in CRLF', () => {
    const crlf = '<<<<<<< HEAD\r\nours\r\n=======\r\ntheirs\r\n>>>>>>> feature\r\n'
    expect(parsedOrThrow(crlf).segments[0]).toMatchObject({
      oursLabel: 'HEAD',
      theirsLabel: 'feature'
    })
  })
})

describe('marker-shaped prose', () => {
  const doc = `intro\n${FILE}outro\n<<<<<<< HEAD\nreal ours\n=======\nreal theirs\n>>>>>>> feature\n`
  const pristine = `intro\n${FILE}outro\nreal ours\n`

  it('is put back as text when a pristine side already holds the block', () => {
    const parsed = withoutProse(parsedOrThrow(doc), doc, { ours: pristine, theirs: 'other\n' })
    expect(parsed?.segments.map((segment) => segment.kind)).toEqual(['stable', 'conflict'])
    expect(parsed?.segments[0]).toEqual({
      kind: 'stable',
      lines: [
        'intro',
        'head',
        '<<<<<<< HEAD',
        'ours',
        '=======',
        'theirs',
        '>>>>>>> feature',
        'tail',
        'outro'
      ]
    })
    expect(sidesOf(parsed).theirs).toBe(`intro\n${FILE}outro\nreal theirs\n`)
  })

  it('is recognised in their side too', () => {
    const parsed = withoutProse(parsedOrThrow(doc), doc, { ours: 'other\n', theirs: pristine })
    expect(regionCount(parsed)).toBe(1)
  })

  it('joins the text either side of a block that was put back', () => {
    const parsed = withoutProse(parsedOrThrow(FILE), FILE, { ours: FILE })
    expect(parsed?.segments).toEqual([
      {
        kind: 'stable',
        lines: ['head', '<<<<<<< HEAD', 'ours', '=======', 'theirs', '>>>>>>> feature', 'tail']
      }
    ])
    expect(sidesOf(parsed)).toEqual({ ours: FILE, theirs: FILE })
  })

  it.each([[undefined], [null], [{}], [{ ours: '', theirs: '' }]])(
    'is left a conflict with the sides %j: guessing would drop a real one',
    (sides) => {
      expect(regionCount(withoutProse(parsedOrThrow(doc), doc, sides))).toBe(2)
    }
  )

  it('leaves a real conflict alone, and a file that could not be read unread', () => {
    const sides = { ours: 'head\nours\ntail\n', theirs: 'head\ntheirs\ntail\n' }
    expect(regionCount(withoutProse(parsedOrThrow(FILE), FILE, sides))).toBe(1)
    expect(withoutProse(null, FILE, sides)).toBeNull()
  })
})

describe('the sides, rebuilt from the markers', () => {
  it('reads each as the whole file with every region answered that way', () => {
    expect(sidesOf(parsedOrThrow(TWO))).toEqual({
      ours: 'head\nours\ntail\nmid\no1\no2\nend',
      theirs: 'head\ntheirs\ntail\nmid\nend'
    })
  })

  it("keeps each line's own ending", () => {
    const mixed = 'head\r\n<<<<<<< HEAD\nours\r\n=======\ntheirs\n>>>>>>> feature\ntail'
    expect(sidesOf(parsedOrThrow(mixed))).toEqual({
      ours: 'head\r\nours\r\ntail',
      theirs: 'head\r\ntheirs\ntail'
    })
  })

  it('is two empty sides for a file that could not be read', () => {
    expect(sidesOf(null)).toEqual({ ours: '', theirs: '' })
  })
})

describe('where each region opens in the result', () => {
  it('is where our side stands, with a count of nothing where our side deleted', () => {
    expect(openingSpans(parsedOrThrow(TWO))).toEqual([
      { line: 2, count: 1 },
      { line: 5, count: 2 }
    ])
    const deleted =
      'a\n<<<<<<< HEAD\n=======\ntheirs\n>>>>>>> f\nb\n<<<<<<< HEAD\nx\n=======\ny\n>>>>>>> f\n'
    expect(openingSpans(parsedOrThrow(deleted))).toEqual([
      { line: 2, count: 0 },
      { line: 3, count: 1 }
    ])
  })

  it('is nowhere in a file with no region, or one that could not be read', () => {
    expect(openingSpans(parsedOrThrow('plain\n'))).toEqual([])
    expect(openingSpans(null)).toEqual([])
  })
})
