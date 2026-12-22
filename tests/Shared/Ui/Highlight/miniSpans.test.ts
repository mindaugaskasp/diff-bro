import { describe, expect, it, vi } from 'vitest'
import { miniLines } from '../../../../src/Shared/Ui/Highlight/miniLines'
import { miniSpans } from '../../../../src/Shared/Ui/Highlight/miniSpans'
import type { MiniSpan } from '../../../../src/Shared/Ui/Highlight/MiniSpan'

const rolesOf = (spans: readonly MiniSpan[]): [string, string][] =>
  spans.filter((span) => span.role !== '').map((span) => [span.role, span.text])

const lineOf = (spans: readonly MiniSpan[]): string => spans.map((span) => span.text).join('')

const rolesIn = (line: string, language: string): [string, string][] =>
  rolesOf(miniSpans(line, language))

describe('miniSpans', () => {
  // A preview shows the snippet; colour must never cost a character of it.
  it.each([
    ['const x = "hi" // note', 'javascript'],
    ['  name: diff-engine   # trailing', 'yaml'],
    ['SELECT * FROM t -- all', 'sql'],
    ['', 'python'],
    ['   ', 'yaml'],
    ['"unterminated', 'json'],
    ['a\tb  c', 'plaintext'],
    ["const s = `it's ${x} here`", 'javascript'],
    ['const re = /ab+c/gi', 'javascript'],
    ['<a href="x">hi</a>', 'html']
  ])('gives %j back exactly, whatever it colours', (line, language) => {
    expect(lineOf(miniSpans(line, language))).toBe(line)
  })

  it('colours a YAML key, its comment and a number', () => {
    expect(rolesIn('replicas: 3 # scale', 'yaml')).toEqual([
      ['property', 'replicas'],
      ['number', '3'],
      ['comment', '# scale']
    ])
  })

  it('colours a JSON key apart from its string', () => {
    expect(rolesIn('  "name": "bro",', 'json')).toEqual([
      ['property', '"name"'],
      ['string', '"bro"']
    ])
  })

  it('colours JavaScript keywords, strings and line comments', () => {
    expect(rolesIn('const a = "x" // why', 'javascript')).toEqual([
      ['keyword', 'const'],
      ['string', '"x"'],
      ['comment', '// why']
    ])
  })

  it('uses -- for an SQL comment', () => {
    expect(rolesIn('SELECT 1 -- one', 'sql')).toEqual([
      ['keyword', 'SELECT'],
      ['number', '1'],
      ['comment', '-- one']
    ])
  })

  // cd is a shell builtin, not a keyword: the grammar makes that distinction.
  it('uses # for shell and python, under Monaco’s names for them', () => {
    expect(rolesIn('cd /tmp # go', 'shell')).toEqual([
      ['property', 'cd'],
      ['comment', '# go']
    ])
    expect(rolesIn('if true; then # here', 'shell')[0]).toEqual(['keyword', 'if'])
    expect(rolesIn('def f(): # here', 'python')[0]).toEqual(['keyword', 'def'])
    expect(rolesIn('curl x # go', 'curl').at(-1)).toEqual(['comment', '# go'])
    expect(rolesIn('FROM node:22', 'dockerfile')[0]).toEqual(['keyword', 'FROM'])
    expect(rolesIn('<a b="c"/>', 'xml')).toEqual(rolesIn('<a b="c"/>', 'html'))
  })

  it('does not treat a # inside a string as a comment', () => {
    expect(rolesIn('name: "a # b"', 'yaml')).toEqual([
      ['property', 'name'],
      ['string', '"a # b"']
    ])
  })

  it('does not colour a keyword that is only part of a longer word', () => {
    expect(rolesIn('constant = 1', 'javascript')).toEqual([['number', '1']])
  })

  it('handles an escaped quote inside a string', () => {
    expect(rolesIn(String.raw`a = "say \"hi\"" `, 'javascript')).toEqual([
      ['string', String.raw`"say \"hi\""`]
    ])
  })

  it('leaves plain text and unknown languages uncoloured', () => {
    expect(rolesIn('const not really code', 'plaintext')).toEqual([])
    expect(rolesIn('const x = 1', '')).toEqual([])
    expect(rolesIn('const x = 1', 'klingon')).toEqual([])
    expect(rolesOf(miniSpans('const x = 1', null))).toEqual([])
    expect(rolesOf(miniSpans('const x = 1', undefined))).toEqual([])
  })

  it('does not take one of Prism’s own helpers for a grammar', () => {
    expect(miniSpans('const x = 1', 'extend')).toEqual([{ text: 'const x = 1', role: '' }])
    expect(miniSpans('const x = 1', 'toString')).toEqual([{ text: 'const x = 1', role: '' }])
  })

  it('colours a regex literal as a literal, not as division', () => {
    expect(
      miniSpans('const re = /ab+c/gi', 'javascript').some((span) => span.role === 'string')
    ).toBe(true)
  })

  it('colours an attribute apart from the tag it sits in', () => {
    const spans = miniSpans('<a href="x">hi</a>', 'html')
    expect(spans.some((span) => span.role === 'string' && span.text.includes('"x"'))).toBe(true)
  })

  it('colours a CSS rule', () => {
    expect(rolesIn('  color: var(--text);', 'css').some(([role]) => role === 'property')).toBe(true)
  })

  it('merges neighbours of one role into one span', () => {
    const spans = miniSpans('plain words only', 'javascript')
    expect(spans).toEqual([{ text: 'plain words only', role: '' }])
  })
})

describe('miniLines', () => {
  it('splits a snippet into spans for each line', () => {
    const lines = miniLines('# a note\nreplicas: 3', 'yaml')
    expect(lines.map(rolesOf)).toEqual([
      [['comment', '# a note']],
      [
        ['property', 'replicas'],
        ['number', '3']
      ]
    ])
  })

  // Each line stands alone, so an unclosed string cannot bleed into the rest.
  it('does not carry a string across lines', () => {
    expect(rolesOf(miniLines('a = "open\nb = 2', 'javascript')[1] ?? [])).toEqual([['number', '2']])
  })

  it('gives an empty text one empty line', () => {
    expect(miniLines('', 'yaml')).toEqual([[{ text: '', role: '' }]])
  })
})

const PRISM = '../../../../src/Shared/Ui/Highlight/prism'

// Prism is swapped for a tokenizer that misbehaves the way a grammar bug would.
async function spansFrom(tokenize: () => unknown[], line: string): Promise<MiniSpan[]> {
  vi.resetModules()
  vi.doMock(PRISM, () => ({ prism: { languages: { javascript: {} }, tokenize } }))
  const fresh = await import('../../../../src/Shared/Ui/Highlight/miniSpans')
  vi.doUnmock(PRISM)
  return fresh.miniSpans(line, 'javascript')
}

const failingTokenize = (): unknown[] => {
  throw new RangeError('Maximum call stack size exceeded')
}

describe('miniSpans over a tokenizer that misbehaves', () => {
  it('leaves a line plain when the tokens would drop a character of it', async () => {
    const spans = await spansFrom(() => ['const x'], 'const x = 1')
    expect(spans).toEqual([{ text: 'const x = 1', role: '' }])
  })

  it('leaves a line plain when the tokenizer fails on it', async () => {
    expect(await spansFrom(failingTokenize, 'const x = 1')).toEqual([
      { text: 'const x = 1', role: '' }
    ])
  })

  it('reads a token nested alone under another with its parent’s role', async () => {
    const nested = [{ type: 'string', content: { type: 'plain', content: 'x' } }]
    expect(await spansFrom(() => nested, 'x')).toEqual([{ text: 'x', role: 'string' }])
  })
})
