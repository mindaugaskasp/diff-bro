import { describe, it, expect } from 'vitest'
import {
  FORMAT_TYPES,
  formatAs,
  suggestedFormatType
} from '../../../src/renderer/src/utils/formatType'
import en from '../../../src/shared-legacy/i18n/en.json'

const message = (key) => key.split('.').reduce((node, part) => node?.[part], en)

describe('FORMAT_TYPES', () => {
  it('offers the three formatters the app has, each with a catalogue label', () => {
    expect(FORMAT_TYPES.map((t) => t.id)).toEqual(['json', 'xml', 'sql'])
    for (const type of FORMAT_TYPES) expect(typeof message(type.labelKey)).toBe('string')
  })
})

describe('suggestedFormatType', () => {
  it("starts on the snippet's own language when that can be formatted", () => {
    expect(suggestedFormatType('xml', '{"a":1}')).toBe('xml')
    expect(suggestedFormatType('sql', '<a/>')).toBe('sql')
    expect(suggestedFormatType('json', 'select 1')).toBe('json')
  })

  it('otherwise goes by what the content looks like', () => {
    expect(suggestedFormatType('plaintext', '  {"a":1}')).toBe('json')
    expect(suggestedFormatType('markdown', '[1,2]')).toBe('json')
    expect(suggestedFormatType('claude', '\n<note>hi</note>')).toBe('xml')
  })

  it('falls back to JSON', () => {
    expect(suggestedFormatType('plaintext', 'hello')).toBe('json')
    expect(suggestedFormatType(undefined, '')).toBe('json')
  })
})

describe('formatAs', () => {
  it('pretty-prints JSON', () => {
    expect(formatAs('json', '{"a":[1,2]}')).toEqual({
      ok: true,
      text: '{\n  "a": [\n    1,\n    2\n  ]\n}'
    })
  })

  it('indents XML', () => {
    expect(formatAs('xml', '<a><b>1</b></a>')).toEqual({ ok: true, text: '<a>\n  <b>1</b>\n</a>' })
  })

  it('formats SQL', () => {
    const res = formatAs('sql', 'select id from users where id = 1')
    expect(res.ok).toBe(true)
    expect(res.text).toMatch(/SELECT[\s\S]*FROM users/i)
  })

  it('refuses content that is not valid for the type, and returns no text', () => {
    expect(formatAs('json', '{"a":')).toEqual({ ok: false })
    expect(formatAs('xml', '{"a":1}')).toEqual({ ok: false })
    expect(formatAs('xml', '<a><b></a>')).toEqual({ ok: false })
    expect(formatAs('sql', 'hello there')).toEqual({ ok: false })
  })

  it('refuses a type it does not know', () => {
    expect(formatAs('yaml', 'a: 1')).toEqual({ ok: false })
    expect(formatAs('toString', 'a: 1')).toEqual({ ok: false })
  })
})
