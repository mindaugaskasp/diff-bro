import { describe, expect, it } from 'vitest'
import {
  base64Decode,
  base64DecodeParts,
  base64Encode,
  buildQuery,
  byteLength,
  decodeUrl,
  encodeUrl,
  parseQuery
} from './subject'

const HELLO = base64Encode('hello world')

describe('Base64 refusals', () => {
  it('throws on input that is not Base64', () => {
    expect(() => base64Decode('not-valid-base64!!!')).toThrow()
  })

  it('throws on Base64 whose bytes are not UTF-8', () => {
    expect(() => base64Decode('//79')).toThrow()
  })

  it('throws when no part of a text decodes, so the tool can say so', () => {
    expect(() => base64DecodeParts('plain words only, nothing encoded!')).toThrow()
  })

  it('tries only the whole run when symbols are too many to search', () => {
    expect(() => base64DecodeParts(`${'x-'.repeat(17)}${HELLO}`)).toThrow()
    expect(base64DecodeParts(`${'x-'.repeat(8)}${HELLO}`)).toBe(`${'x-'.repeat(8)}hello world`)
  })

  it('leaves a run whose bytes are not printable text', () => {
    const binary = btoa(String.fromCodePoint(0, 1, 2, 3, 4, 5, 6, 7))
    expect(base64DecodeParts(`${binary} ${HELLO}`)).toBe(`${binary} hello world`)
  })

  it('keeps tabs and line breaks as printable', () => {
    const tabbed = base64Encode('column\tone\r\nrow two')
    expect(base64DecodeParts(`see ${tabbed} here`)).toBe('see column\tone\r\nrow two here')
  })

  it('leaves a run shorter than eight characters', () => {
    expect(() => base64DecodeParts('say aGVsbG8 twice')).toThrow()
  })

  it('leaves a split part shorter than twelve characters', () => {
    expect(base64DecodeParts(`TEST-aGVsbG8h ${HELLO}`)).toBe(`TEST-aGVsbG8h hello world`)
  })

  it.each([
    '550e8400-e29b-41d4-a716-446655440000',
    'd0193b96-1b64-d94e-0783-9b200b390733',
    '6baf5ba8-01b7-48f1-7d39-ae1a63173b7f',
    'czJoPWopZWE-jQNh4or7ic0uLzNuhkwAc8uvn1vc5a-',
    'sha512-v2kDEe57lecTulaDIuNTPy3Ry4gLGJ6Z1O3vE1krgXZNrsQ+LFTGHVxVjcXPs17LhbZVGedAJv8XZ1tvj5FvSg==',
    'some-important-configuration-settings',
    '/usr/local/share/applications/settings'
  ])('leaves %s alone', (word) => {
    expect(base64DecodeParts(`${word} ${HELLO}`)).toBe(`${word} hello world`)
  })
})

describe('Base64 encoding and decoding', () => {
  it('produces standard Base64', () => {
    expect(base64Encode('hello')).toBe('aGVsbG8=')
    expect(base64Encode('')).toBe('')
  })

  it.each(['hello world', '日本語 — emoji 🎉 café', ''])('round-trips %j', (text) => {
    expect(base64Decode(base64Encode(text))).toBe(text)
  })

  it('swaps +/ for -_ and strips padding in URL-safe mode', () => {
    expect(base64Encode('>>>')).toBe('Pj4+')
    expect(base64Encode('>>>', { isUrlSafe: true })).toBe('Pj4-')
    expect(base64Encode('???', { isUrlSafe: true })).toBe('Pz8_')
    expect(base64Encode('hello', { isUrlSafe: true })).toBe('aGVsbG8')
    expect(base64Encode('a', { isUrlSafe: true })).toBe('YQ')
  })

  it('decodes URL-safe, unpadded input', () => {
    expect(base64Decode('Pj4-')).toBe('>>>')
    expect(base64Decode('Pz8_')).toBe('???')
    expect(base64Decode('aGVsbG8')).toBe('hello')
    expect(base64Decode('YQ')).toBe('a')
  })

  it('wraps encoded output at 76 columns', () => {
    const wrapped = base64Encode('x'.repeat(120), { shouldWrap: true })
    expect(wrapped.split('\n').map((line) => line.length)).toEqual([76, 76, 8])
    expect(base64Decode(wrapped)).toBe('x'.repeat(120))
  })

  it('wraps nothing when there is nothing to wrap', () => {
    expect(base64Encode('', { shouldWrap: true })).toBe('')
    expect(base64Encode('hi', { shouldWrap: true })).toBe('aGk=')
  })

  it('tolerates whitespace and newlines on decode', () => {
    expect(base64Decode('aGVs\nbG8 =')).toBe('hello')
    expect(base64Decode('  aGVs\tbG8=\r\n')).toBe('hello')
  })

  it('counts UTF-8 bytes, not characters', () => {
    expect(byteLength('abc')).toBe(3)
    expect(byteLength('€')).toBe(3)
    expect(byteLength('')).toBe(0)
  })
})

describe('decoding the Base64 parts of a text', () => {
  it('decodes the Base64 inside mixed text and keeps the rest byte for byte', () => {
    expect(base64DecodeParts(`token:  ${HELLO}\n  end!`)).toBe('token:  hello world\n  end!')
  })

  it('decodes every part it finds', () => {
    const notes = base64Encode('release notes')
    expect(base64DecodeParts(`a ${HELLO} b ${notes} c`)).toBe('a hello world b release notes c')
  })

  it('reads URL-safe and unpadded parts', () => {
    const safe = base64Encode('hello>>> world', { isUrlSafe: true })
    expect(base64DecodeParts(`id ${safe} ok`)).toBe('id hello>>> world ok')
  })

  it('still decodes a whole input, wrapped or short', () => {
    expect(base64DecodeParts('aGVs\nbG8=')).toBe('hello')
    expect(base64DecodeParts('aGVsbG8')).toBe('hello')
  })

  it('leaves ordinary words and paths alone around a part', () => {
    const prose = 'Something important about /usr/local/bin and pre-commit-hooks'
    expect(base64DecodeParts(`${prose} ${HELLO}`)).toBe(`${prose} hello world`)
  })

  it('decodes the part after a prefix joined by a Base64 symbol', () => {
    expect(base64DecodeParts('TEST-ZGZkZmZkZmRmZmZmZmRkZGZmZGZkZg==')).toBe(
      'TEST-dfdffdfdfffffdddffdfdf'
    )
  })

  it.each(['-', '_', '+', '/'])('splits a run at %s', (symbol) => {
    expect(base64DecodeParts(`TEST${symbol}${HELLO}`)).toBe(`TEST${symbol}hello world`)
  })

  it('keeps a suffix after the part', () => {
    expect(base64DecodeParts('TEST-aGVsbG8gd29ybGQh-end')).toBe('TEST-hello world!-end')
  })

  it('keeps a URL-safe part whole when it carries the same symbol', () => {
    const safe = base64Encode('hello>>> world', { isUrlSafe: true })
    expect(safe).toContain('-')
    expect(base64DecodeParts(`TEST-${safe}`)).toBe('TEST-hello>>> world')
  })

  it('decodes two parts joined by a symbol', () => {
    const notes = base64Encode('release notes', { isUrlSafe: true })
    const greeting = base64Encode('hello world!', { isUrlSafe: true })
    expect(base64DecodeParts(`${greeting}-${notes}`)).toBe('hello world!-release notes')
  })

  it('decodes an eight-character run that stands alone', () => {
    expect(base64DecodeParts('say aGVsbG8h twice')).toBe('say hello! twice')
  })
})

describe('URL encoding', () => {
  it('reports a malformed escape as empty', () => {
    expect(decodeUrl('%zz', { isComponent: true })).toBe('')
    expect(decodeUrl('%zz', { isComponent: false })).toBe('')
    expect(decodeUrl('%')).toBe('')
  })

  it('escapes everything as a component and keeps the delimiters as a full URL', () => {
    expect(encodeUrl('a b/c?d', { isComponent: true })).toBe('a%20b%2Fc%3Fd')
    expect(encodeUrl('a b/c?d', { isComponent: false })).toBe('a%20b/c?d')
    expect(encodeUrl('a b/c?d')).toBe('a%20b%2Fc%3Fd')
  })

  it('decodes both ways', () => {
    expect(decodeUrl('a%20b%2Fc', { isComponent: true })).toBe('a b/c')
    expect(decodeUrl('a%20b%2Fc')).toBe('a b/c')
    expect(decodeUrl('%2Fpath%20x', { isComponent: false })).toBe('%2Fpath x')
  })
})

describe('query strings', () => {
  it('keeps a pair it cannot decode as it was typed', () => {
    expect(parseQuery('https://x.io?a=%zz&%zz=1').params).toEqual([
      { key: 'a', text: '%zz' },
      { key: '%zz', text: '1' }
    ])
  })

  it('has no params without a query string', () => {
    expect(parseQuery('https://x.io/p')).toEqual({ stem: 'https://x.io/p', params: [] })
    expect(parseQuery('https://x.io/p?')).toEqual({ stem: 'https://x.io/p', params: [] })
    expect(parseQuery('https://x.io/p?#frag')).toEqual({ stem: 'https://x.io/p', params: [] })
    expect(parseQuery('https://x.io/p#frag')).toEqual({ stem: 'https://x.io/p#frag', params: [] })
  })

  it('breaks out decoded pairs and drops the fragment', () => {
    expect(parseQuery('https://x.io/p?q=hello%20world&utm=a+b+c#frag')).toEqual({
      stem: 'https://x.io/p',
      params: [
        { key: 'q', text: 'hello world' },
        { key: 'utm', text: 'a b c' }
      ]
    })
  })

  it('reads a bare key, an empty key and an equals sign inside a pair', () => {
    expect(parseQuery('https://x.io?flag&=lone&a=b=c&k+1=v').params).toEqual([
      { key: 'flag', text: '' },
      { key: '', text: 'lone' },
      { key: 'a', text: 'b=c' },
      { key: 'k 1', text: 'v' }
    ])
  })

  it('splits at the first question mark only', () => {
    expect(parseQuery('a?b=1?c')).toEqual({ stem: 'a', params: [{ key: 'b', text: '1?c' }] })
  })

  it('re-encodes the params and drops empty rows', () => {
    const params = [
      { key: 'q', text: 'hello world' },
      { key: 'a', text: 'b&c' },
      { key: '', text: '' },
      { key: 'k=y', text: '' },
      { key: '', text: 'only text' }
    ]
    expect(buildQuery('https://x.io/p', params)).toBe(
      'https://x.io/p?q=hello%20world&a=b%26c&k%3Dy=&=only%20text'
    )
  })

  it('round-trips through parseQuery', () => {
    const url = 'https://x.io/p?q=a%20b&n=1'
    const { stem, params } = parseQuery(url)
    expect(buildQuery(stem, params)).toBe(url)
  })

  it('returns just the stem when there are no active params', () => {
    expect(buildQuery('https://x.io', [{ key: '', text: '' }])).toBe('https://x.io')
    expect(buildQuery('https://x.io', [])).toBe('https://x.io')
  })
})
