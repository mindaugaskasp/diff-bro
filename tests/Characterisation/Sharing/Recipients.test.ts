import { describe, expect, it } from 'vitest'
import {
  foundRecipients,
  identiconCells,
  nameHint,
  sortedRecipients,
  textOf
} from './windowSubject'

const ANA = { fingerprint: 'aa11', label: 'Ana', email: 'ana@work.io' }
const BEN = { fingerprint: 'bb22', label: 'ben', email: 'ben@home.io' }
const CYRUS = { fingerprint: 'cc33', label: 'Cy Banana' }
const DEE = { fingerprint: 'dd44ana', label: 'Dee' }
const KEYS = [DEE, CYRUS, BEN, ANA]
const prints = (rows: readonly { fingerprint: string }[]): string[] =>
  rows.map((row) => row.fingerprint)

describe('the recipients, in order', () => {
  it('sorts by name whatever its case, leaving the list it was given alone', () => {
    expect(prints(sortedRecipients(KEYS))).toEqual(['aa11', 'bb22', 'cc33', 'dd44ana'])
    expect(prints(KEYS)).toEqual(['dd44ana', 'cc33', 'bb22', 'aa11'])
  })

  it('sorts a key with no name first, and nothing as nothing', () => {
    expect(prints(sortedRecipients([ANA, { fingerprint: 'zz' }]))).toEqual(['zz', 'aa11'])
    expect(sortedRecipients(null)).toEqual([])
    expect(sortedRecipients(undefined)).toEqual([])
  })
})

describe('finding a recipient', () => {
  it('keeps every key, by name, when nothing is typed', () => {
    expect(prints(foundRecipients(KEYS))).toEqual(['aa11', 'bb22', 'cc33', 'dd44ana'])
    expect(prints(foundRecipients(KEYS, { query: '  ' }))).toHaveLength(4)
  })

  it('puts a name that starts with the query before one that holds it, then address and fingerprint', () => {
    expect(prints(foundRecipients(KEYS, { query: 'ana' }))).toEqual(['aa11', 'cc33', 'dd44ana'])
    expect(prints(foundRecipients(KEYS, { query: 'B' }))).toEqual(['bb22', 'cc33'])
  })

  it('finds by address and by fingerprint, whatever the case', () => {
    expect(prints(foundRecipients(KEYS, { query: 'HOME.io' }))).toEqual(['bb22'])
    expect(prints(foundRecipients(KEYS, { query: 'CC3' }))).toEqual(['cc33'])
    expect(foundRecipients(KEYS, { query: 'nobody' })).toEqual([])
  })

  it('keeps only keys with an address when asked', () => {
    expect(prints(foundRecipients(KEYS, { isEmailOnly: true }))).toEqual(['aa11', 'bb22'])
    expect(prints(foundRecipients(KEYS, { query: 'ana', isEmailOnly: true }))).toEqual(['aa11'])
    expect(prints(foundRecipients(KEYS, { query: 'ana', isEmailOnly: false }))).toHaveLength(3)
  })

  it('hands back the keys themselves, not copies', () => {
    const [found] = foundRecipients(KEYS, { query: 'ana' })
    expect(found).toBe(ANA)
    expect(Object.keys(found ?? {})).toEqual(['fingerprint', 'label', 'email'])
  })

  it('finds nothing among nothing', () => {
    expect(foundRecipients(null, { query: 'a' })).toEqual([])
    expect(foundRecipients(undefined)).toEqual([])
  })
})

const picture = (fingerprint: unknown): string =>
  identiconCells(fingerprint)
    .map((isOn, index) => (isOn ? '#' : '.') + (index % 5 === 4 ? '\n' : ''))
    .join('')

describe('the picture of a fingerprint', () => {
  it('is twenty-five cells, mirrored left to right', () => {
    const cells = identiconCells('8f3a-22c1-9b0e')
    expect(cells).toHaveLength(25)
    for (const row of [0, 1, 2, 3, 4]) {
      expect(cells[row * 5 + 4]).toBe(cells[row * 5])
      expect(cells[row * 5 + 3]).toBe(cells[row * 5 + 1])
    }
  })

  it('draws the same fingerprint the same way, whatever its case or separators', () => {
    expect(picture('8f3a22c19b0e')).toBe('#...#\n.###.\n##.##\n.###.\n#.#.#\n')
    expect(picture('8F3A-22C1 9B0E')).toBe(picture('8f3a22c19b0e'))
    expect(picture('8f3a22c19b0f')).not.toBe(picture('1f3a22c19b0e'))
  })

  it('reads the digits round again when the fingerprint is short', () => {
    expect(picture('a')).toBe('#.#.#\n.#.#.\n#.#.#\n.#.#.\n#.#.#\n')
  })

  it.each([[null], [undefined], [''], ['zzzz'], ['0000'], ['ffff']])(
    'never draws the fingerprint %j blank or solid',
    (fingerprint) => {
      const filled = identiconCells(fingerprint).filter(Boolean).length
      expect(filled === 1 || filled === 24).toBe(true)
      expect(identiconCells(fingerprint)[12]).toBe(filled === 1)
    }
  )
})

describe('a key name, as it is typed', () => {
  const known = [
    { fingerprint: 'aa11', label: 'Ana' },
    { fingerprint: 'bb22', label: 'Ben' }
  ]

  it('counts the tidied name against the limit', () => {
    expect(nameHint('  Ana   K  ')).toEqual({
      problem: null,
      count: textOf('keyName.counter', { n: 5, max: 40 }),
      message: ''
    })
  })

  it('asks for a name when there is none', () => {
    expect(nameHint('   ')).toEqual({
      problem: 'empty',
      count: textOf('keyName.counter', { n: 0, max: 40 }),
      message: textOf('keyName.empty')
    })
  })

  it('says a name over the limit is too long, and one at it is not', () => {
    expect(nameHint('x'.repeat(40)).problem).toBeNull()
    expect(nameHint('x'.repeat(41))).toMatchObject({
      problem: 'too-long',
      message: textOf('keyName.tooLong', { max: 40 }),
      count: textOf('keyName.counter', { n: 41, max: 40 })
    })
  })

  it('names the key that already wears the name', () => {
    expect(nameHint(' ana ', { trusted: known })).toMatchObject({
      problem: 'taken',
      message: textOf('keyName.taken', { name: 'Ana' })
    })
    expect(nameHint('ana', { trusted: known, fingerprint: 'bb22' }).problem).toBe('taken')
    expect(nameHint('ana', { trusted: known, fingerprint: null }).problem).toBe('taken')
  })

  it('lets a key keep its own name, and takes any name when no keys are given', () => {
    expect(nameHint('ana', { trusted: known, fingerprint: 'aa11' }).problem).toBeNull()
    expect(nameHint('Ana').problem).toBeNull()
    expect(nameHint('Cy', { trusted: known }).message).toBe('')
  })

  it('says a name is empty or too long before it says it is taken', () => {
    const long = 'x'.repeat(41)
    expect(nameHint(long, { trusted: [{ fingerprint: 'f', label: long }] }).problem).toBe(
      'too-long'
    )
    expect(nameHint('', { trusted: [{ fingerprint: 'f', label: '' }] }).problem).toBe('empty')
  })
})
