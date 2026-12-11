import { describe, expect, it } from 'vitest'
import {
  BODY_ABORT,
  BODY_SAVE,
  type Draft,
  SYNTAXES,
  bodyFrom,
  cliSnippetName,
  draftFrom,
  handoffText,
  paint,
  syntaxFor,
  syntaxHelp,
  termFrom
} from './subject'

const PLAIN = { isColoured: false, width: 80 }
const COLOUR = { isColoured: true, width: 80 }
const ESC = String.fromCodePoint(27)
const MORNING = new Date(2026, 7, 1, 9, 4)

const draft = (changes: Partial<Draft> = {}): Draft => ({
  name: 'Prod schema',
  language: 'sql',
  content: 'SELECT 1\nFROM dual',
  tags: ['cli', 'db'],
  ...changes
})

describe('the syntax a reader names', () => {
  it('offers the languages the editor does, and auto is not one to pick', () => {
    expect(SYNTAXES).toContain('sql')
    expect(SYNTAXES).toContain('php')
    expect(SYNTAXES).not.toContain('auto')
    expect(SYNTAXES.length).toBeGreaterThan(5)
  })

  it('is auto for nothing, and for anything it does not know', () => {
    for (const answer of [
      '',
      '   ',
      null,
      undefined,
      'klingon',
      'toString',
      '0',
      '-1',
      '1.5',
      '999'
    ]) {
      expect(syntaxFor(answer)).toBe('auto')
    }
  })

  it('is read by name, trimmed and in any case', () => {
    expect(syntaxFor('sql')).toBe('sql')
    expect(syntaxFor('  SQL  ')).toBe('sql')
  })

  // A number means the row a reader can see; as a flag it would re-point each
  // time the list grew.
  it('is read by number only at the prompt that printed the rows', () => {
    expect(syntaxFor('1')).toBe(SYNTAXES[0])
    expect(syntaxFor(String(SYNTAXES.length))).toBe(SYNTAXES.at(-1))
    expect(syntaxFor(String(SYNTAXES.length + 1))).toBe('auto')
    expect(syntaxFor('1', true)).toBe(SYNTAXES[0])
    expect(syntaxFor('1', false)).toBe('auto')
    expect(syntaxFor('sql', false)).toBe('sql')
  })
})

describe('the body typed at the prompt', () => {
  it('saves on :wq or :x and discards on :q or :a, as vim means them', () => {
    expect(BODY_SAVE).toEqual([':wq', ':x'])
    expect(BODY_ABORT).toEqual([':q', ':a'])
  })

  it('is discarded by an abort line, whatever was typed before it', () => {
    expect(bodyFrom(['one', 'two', ':q', 'three'])).toEqual({ content: '', isCancelled: true })
    expect(bodyFrom(['one', '  :a  '])).toEqual({ content: '', isCancelled: true })
  })

  it('ends at a save line or at the end of input, and keeps every line before it as typed', () => {
    expect(bodyFrom(['  one', '', 'two  ', ':wq', 'after'])).toEqual({
      content: '  one\n\ntwo  ',
      isCancelled: false
    })
    expect(bodyFrom(['one', ' :x ', ':q'])).toEqual({ content: 'one', isCancelled: false })
    expect(bodyFrom(['one', null, ':q'])).toEqual({ content: 'one', isCancelled: false })
    expect(bodyFrom([])).toEqual({ content: '', isCancelled: false })
  })

  // Matched only as a whole line, so a body may talk about vim.
  it('keeps a line that only mentions a command', () => {
    expect(bodyFrom(['echo ":wq"', 'x :q', ':wq!'])).toEqual({
      content: 'echo ":wq"\nx :q\n:wq!',
      isCancelled: false
    })
  })
})

describe('what the answers add up to', () => {
  it('is nothing to save for a body that is empty or only whitespace', () => {
    for (const content of ['', '  \n\t ', null, undefined]) {
      expect(draftFrom({ name: 'X', syntax: 'sql', content })).toBeNull()
    }
  })

  it('is tagged cli, then with each tag the reader gave, trimmed', () => {
    expect(draftFrom({ content: 'x', tags: [' db ', '', '  ', 'ops', 7] })?.tags).toEqual([
      'cli',
      'db',
      'ops',
      '7'
    ])
    expect(draftFrom({ content: 'x' })?.tags).toEqual(['cli'])
    expect(draftFrom({ content: 'x', tags: null })?.tags).toEqual(['cli'])
  })

  it('keeps the body as typed and trims the name', () => {
    expect(draftFrom({ name: '  Prod schema ', syntax: 'sql', content: '  SELECT 1\n' })).toEqual({
      name: 'Prod schema',
      language: 'sql',
      content: '  SELECT 1\n',
      tags: ['cli']
    })
  })

  it('names an unnamed snippet by when it was made, and says where it came from', () => {
    expect(cliSnippetName(MORNING)).toBe('2026-08-01 09:04 - cli snippet')
    expect(draftFrom({ content: 'x', now: MORNING })?.name).toBe('2026-08-01 09:04 - cli snippet')
    expect(draftFrom({ name: '   ', content: 'x', now: MORNING })?.name).toBe(
      '2026-08-01 09:04 - cli snippet'
    )
  })

  it('reads a syntax by number only when told the rows were shown', () => {
    expect(draftFrom({ content: 'x', syntax: '1' })?.language).toBe('auto')
    expect(draftFrom({ content: 'x', syntax: '1', isNumbered: true })?.language).toBe(SYNTAXES[0])
    expect(draftFrom({ content: 'x' })?.language).toBe('auto')
  })
})

describe('what the terminal sees', () => {
  // NO_COLOR is a convention to follow, and a redirect is not a terminal.
  it('is coloured only on a terminal that has not asked otherwise', () => {
    expect(termFrom({}, { isTTY: true, columns: 120 })).toEqual({ isColoured: true, width: 120 })
    expect(termFrom({ NO_COLOR: '1' }, { isTTY: true, columns: 120 })).toEqual({
      isColoured: false,
      width: 120
    })
    expect(termFrom({}, { isTTY: false })).toEqual({ isColoured: false, width: 80 })
    expect(termFrom({}, {})).toEqual({ isColoured: false, width: 80 })
    expect(termFrom({ NO_COLOR: '' }, { isTTY: true })).toEqual({ isColoured: true, width: 80 })
  })

  it('paints with a code and a reset, or not at all', () => {
    expect(paint('cyan', 'x', COLOUR)).toBe(`${ESC}[36mx${ESC}[0m`)
    expect(paint('dim', 'x', COLOUR)).toBe(`${ESC}[2mx${ESC}[0m`)
    expect(paint('bold', 'x', COLOUR)).toBe(`${ESC}[1mx${ESC}[0m`)
    expect(paint('cyan', 'x', PLAIN)).toBe('x')
    expect(paint('mauve', 'x', COLOUR)).toBe('x')
    expect(paint('toString', 'x', COLOUR)).toBe('x')
  })

  it('folds the syntax names into indented rows that fit the width', () => {
    expect(syntaxHelp(['aa', 'bb', 'cc', 'dd'], 9, PLAIN)).toEqual(['  aa bb', '  cc dd'])
    expect(syntaxHelp(['aa', 'bb', 'cc'], 80, PLAIN)).toEqual(['  aa bb cc'])
    expect(syntaxHelp(['aa', 'bb'], 7, PLAIN)).toEqual(['  aa bb'])
    expect(syntaxHelp(['aa', 'bb'], 6, PLAIN)).toEqual(['  aa', '  bb'])
    expect(syntaxHelp([], 80, PLAIN)).toEqual([])
    expect(syntaxHelp(['aa'], 80, COLOUR)).toEqual([`${ESC}[2m  aa${ESC}[0m`])
  })

  // Narrow is a bad experience, not a broken one.
  it('gives a name longer than the terminal a row of its own', () => {
    expect(syntaxHelp(['aa', 'longername', 'bb'], 4, PLAIN)).toEqual([
      '  aa',
      '  longername',
      '  bb'
    ])
    expect(syntaxHelp(['aa', 'bb'], 0, PLAIN)).toEqual(['  aa', '  bb'])
  })

  // The asking process never learns whether the app saved, so it says what it knows.
  it('says the draft was handed over, never that it was saved', () => {
    expect(handoffText(draft(), PLAIN)).toBe(
      '✓ Handed to Diff Bro\n  Prod schema · sql · 2 lines · tagged cli db'
    )
    expect(handoffText(draft({ content: 'one' }), PLAIN)).toContain(' · 1 line · ')
    expect(handoffText(draft({ content: '' }), PLAIN)).toContain(' · 0 lines · ')
  })

  it('says a name is coming for an unnamed draft, and that the syntax is detected for auto', () => {
    expect(handoffText(draft({ name: '', language: 'auto' }), PLAIN)).toBe(
      '✓ Handed to Diff Bro\n  (unnamed — Diff Bro will name it) · detected · 2 lines · tagged cli db'
    )
  })

  it('colours the tick, the name, the separators and the tags', () => {
    const text = handoffText(draft(), COLOUR)
    expect(
      text.startsWith(`${ESC}[32m✓${ESC}[0m Handed to Diff Bro\n  ${ESC}[1mProd schema${ESC}[0m`)
    ).toBe(true)
    expect(text).toContain(`${ESC}[2m · ${ESC}[0m`)
    expect(text.endsWith(`tagged ${ESC}[33mcli db${ESC}[0m`)).toBe(true)
  })
})
