import { describe, expect, it } from 'vitest'
import {
  TEMPLATE_TOKENS,
  canFill,
  expandTemplates,
  fillTemplate,
  fillVars,
  hasTemplate,
  parseTemplateVars,
  presetFills,
  sentenceCaseName,
  untitledName
} from './rulesSubject'

// Wednesday 5 August 2026, 14:32 local.
const MOMENT = new Date(2026, 7, 5, 14, 32)
const expand = (text: unknown, now = MOMENT): string =>
  expandTemplates(text, { now, locale: 'en-GB' })

describe("a snippet's name", () => {
  it('has its first character upper-cased and the rest left as written', () => {
    expect(sentenceCaseName('auth token')).toBe('Auth token')
    expect(sentenceCaseName('iOS build steps')).toBe('IOS build steps')
    expect(sentenceCaseName('curl -X POST examples')).toBe('Curl -X POST examples')
    expect(sentenceCaseName('API keys')).toBe('API keys')
    expect(sentenceCaseName('über den wolken')).toBe('Über den wolken')
  })

  it('is left alone when it opens with something that has no upper case', () => {
    expect(sentenceCaseName('1password notes')).toBe('1password notes')
    expect(sentenceCaseName('.env template')).toBe('.env template')
    expect(sentenceCaseName('🚀 launch notes')).toBe('🚀 launch notes')
  })

  it('is empty for nothing', () => {
    expect(sentenceCaseName('')).toBe('')
    expect(sentenceCaseName(null)).toBe('')
    expect(sentenceCaseName(undefined)).toBe('')
  })

  it('falls back to Untitled stamped with the local date and minute', () => {
    expect(untitledName(new Date(2026, 6, 31, 9, 5))).toBe('Untitled 2026-07-31 09:05')
    expect(untitledName(new Date(2026, 11, 1, 23, 59))).toBe('Untitled 2026-12-01 23:59')
  })
})

describe('the tokens a name may hold', () => {
  it('resolves the date tokens to something sortable', () => {
    expect(expand('Notes {{today}}')).toBe('Notes 2026-08-05')
    expect(expand('{{yesterday}}')).toBe('2026-08-04')
    expect(expand('{{tomorrow}}')).toBe('2026-08-06')
    expect(expand('{{year}}')).toBe('2026')
  })

  it('crosses a month and a year for yesterday and tomorrow', () => {
    expect(expand('{{yesterday}}', new Date(2026, 0, 1, 12))).toBe('2025-12-31')
    expect(expand('{{tomorrow}}', new Date(2026, 0, 31, 12))).toBe('2026-02-01')
  })

  it('resolves the clock tokens', () => {
    expect(expand('{{time}}')).toBe('14:32')
    expect(expand('{{now}}')).toBe('2026-08-05 14:32')
  })

  it('resolves the named tokens through the locale', () => {
    expect(expand('{{weekday}}')).toBe('Wednesday')
    expect(expand('{{month}}')).toBe('August')
    expect(expandTemplates('{{weekday}}', { now: MOMENT, locale: 'de-DE' })).toBe('Mittwoch')
    expect(expandTemplates('{{month}}', { now: MOMENT })).toBe('August')
  })

  it('pads single digits, so names sort as text', () => {
    expect(expand('{{today}}', new Date(2026, 0, 3, 9, 5))).toBe('2026-01-03')
    expect(expand('{{time}}', new Date(2026, 0, 3, 9, 5))).toBe('09:05')
  })

  it('replaces every occurrence, whatever its spacing or case', () => {
    expect(expand('{{today}} → {{today}}')).toBe('2026-08-05 → 2026-08-05')
    expect(expand('{{ today }}')).toBe('2026-08-05')
    expect(expand('{{TODAY}}')).toBe('2026-08-05')
  })

  it('leaves an unknown token exactly as typed', () => {
    expect(expand('Build {{version}}')).toBe('Build {{version}}')
    expect(expand('{{}}')).toBe('{{}}')
    expect(expand('{{to day}}')).toBe('{{to day}}')
  })

  it('leaves ordinary text alone, and nothing is empty', () => {
    expect(expand('Just a name')).toBe('Just a name')
    expect(expand('')).toBe('')
    expect(expandTemplates(null)).toBe('')
    expect(expandTemplates(undefined)).toBe('')
  })

  it('numbers an ordinary ISO week', () => {
    expect(expand('{{week}}')).toBe('2026-W32')
    expect(expand('{{week}}', new Date(2026, 7, 9))).toBe('2026-W32')
    expect(expand('{{week}}', new Date(2026, 7, 10))).toBe('2026-W33')
  })

  it('gives a 1 January the year of its Thursday', () => {
    expect(expand('{{week}}', new Date(2027, 0, 1))).toBe('2026-W53')
    expect(expand('{{week}}', new Date(2026, 0, 1))).toBe('2026-W01')
    expect(expand('{{week}}', new Date(2026, 11, 28))).toBe('2026-W53')
  })

  it('says whether a text has anything to expand, the same way twice', () => {
    expect(hasTemplate('a {{today}} b')).toBe(true)
    expect(hasTemplate('a {{today}} b')).toBe(true)
    expect(hasTemplate('{{ whatever }}')).toBe(true)
    expect(hasTemplate('plain')).toBe(false)
    expect(hasTemplate('{{ }}')).toBe(false)
    expect(hasTemplate(null)).toBe(false)
  })

  it('lists nine tokens in the order the hint shows them, each under a catalogue key', () => {
    expect(TEMPLATE_TOKENS.map((spec) => spec.token)).toEqual([
      'today',
      'time',
      'now',
      'yesterday',
      'tomorrow',
      'week',
      'weekday',
      'month',
      'year'
    ])
    for (const spec of TEMPLATE_TOKENS) {
      expect(spec.labelKey).toBe(`snippetTemplates.${spec.token}`)
      expect(expand(`{{${spec.token}}}`)).not.toBe(`{{${spec.token}}}`)
    }
  })

  it('starts a fill-in with the date tokens filled and every other blank empty', () => {
    expect(presetFills(['service', 'today', 'Weekday'], { now: MOMENT, locale: 'en-GB' })).toEqual({
      service: '',
      today: '2026-08-05',
      Weekday: 'Wednesday'
    })
    expect(presetFills([], { now: MOMENT })).toEqual({})
  })
})

describe('the blanks in a snippet', () => {
  it('are the distinct names in first-seen order, whatever the spacing inside the braces', () => {
    const text = 'Review {{ file }} for {{issue}}, then re-check {{file}} of {{a.b-c}}.'
    expect(parseTemplateVars(text)).toEqual(['file', 'issue', 'a.b-c'])
  })

  it('are none for text with no blanks, or nothing', () => {
    expect(parseTemplateVars('no vars here')).toEqual([])
    expect(parseTemplateVars('{{two words}}')).toEqual([])
    expect(parseTemplateVars('')).toEqual([])
    expect(parseTemplateVars(null)).toEqual([])
  })

  it('are not read from Mermaid, where the braces draw a hexagon', () => {
    expect(canFill('mermaid')).toBe(false)
    expect(fillVars('mermaid', 'A{{Decide}} --> B{{ Ship }}')).toEqual([])
    expect(canFill('claude')).toBe(true)
    expect(fillVars('plaintext', 'Hi {{name}}')).toEqual(['name'])
  })

  it('take what was filled in, one answer everywhere it is asked', () => {
    const text = '{{lang}} review of {{ file }} ({{lang}})'
    expect(fillTemplate(text, { lang: 'Go', file: 'main.go' })).toBe('Go review of main.go (Go)')
  })

  it('stay as typed when left unfilled or blank', () => {
    expect(fillTemplate('hi {{name}}', {})).toBe('hi {{name}}')
    expect(fillTemplate('hi {{name}}', { name: '' })).toBe('hi {{name}}')
    expect(fillTemplate('hi {{name}}', null)).toBe('hi {{name}}')
    expect(fillTemplate(null, {})).toBe('')
  })
})
