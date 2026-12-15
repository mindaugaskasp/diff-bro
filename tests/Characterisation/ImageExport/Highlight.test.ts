import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick, ref } from 'vue'
import {
  SYNTAX_ROLES,
  type Token,
  type Tokenizer,
  highlightedCode,
  roleOf,
  spansFor
} from './highlightSubject'

const token = (offset: number, type: string): Token => ({ offset, type })

describe('the role a token is painted in', () => {
  it('is one of five', () => {
    expect(SYNTAX_ROLES).toEqual(['keyword', 'string', 'number', 'property', 'comment'])
  })

  it('is told by the first part of the editor’s name for it', () => {
    expect(roleOf('keyword.json')).toBe('keyword')
    expect(roleOf('keyword.class.java')).toBe('keyword')
    expect(roleOf('string.escape.python')).toBe('string')
    expect(roleOf('number.js')).toBe('number')
    expect(roleOf('constant.mermaid')).toBe('number')
    expect(roleOf('comment.content.xml')).toBe('comment')
    expect(roleOf('tag.xml')).toBe('property')
    expect(roleOf('type.yaml')).toBe('property')
  })

  it('tells a key from the text it names, and an attribute from what it holds', () => {
    expect([roleOf('string.key.json'), roleOf('string.value.json')]).toEqual(['property', 'string'])
    expect([roleOf('attribute.name.css'), roleOf('attribute.value.xml')]).toEqual([
      'property',
      'string'
    ])
    expect(roleOf('attribute.value.hex.css')).toBe('string')
    expect([roleOf('string'), roleOf('attribute')]).toEqual(['string', 'property'])
  })

  it('is none for plain text, and for what is no name at all', () => {
    for (const type of ['', 'identifier.js', 'white.python', 'delimiter.bracket.js', 'source']) {
      expect(roleOf(type)).toBe('')
    }
    expect([roleOf(null), roleOf(undefined)]).toEqual(['', ''])
  })
})

describe('a line as coloured runs', () => {
  it('is cut where each token starts', () => {
    const tokens = [token(0, 'keyword.js'), token(5, ''), token(10, 'number.js')]
    expect(spansFor('const a = 1', tokens)).toEqual([
      { text: 'const', role: 'keyword' },
      { text: ' a = ', role: '' },
      { text: '1', role: 'number' }
    ])
  })

  it('is the line again when its runs are put together', () => {
    const line = '  "n": 42,  '
    const tokens = [
      token(0, ''),
      token(2, 'string.key.json'),
      token(5, ''),
      token(7, 'number.json')
    ]
    expect(
      spansFor(line, tokens)
        .map((span) => span.text)
        .join('')
    ).toBe(line)
  })

  it('is one plain run where there are no tokens, even for an empty line', () => {
    expect(spansFor('just words', [])).toEqual([{ text: 'just words', role: '' }])
    expect(spansFor('just words', null)).toEqual([{ text: 'just words', role: '' }])
    expect(spansFor('just words')).toEqual([{ text: 'just words', role: '' }])
    expect(spansFor('', [])).toEqual([{ text: '', role: '' }])
    expect(spansFor(null, [])).toEqual([{ text: '', role: '' }])
  })

  it('holds no token that starts past its end, and no run of no width', () => {
    expect(spansFor('ab', [token(0, 'keyword.js'), token(99, 'number.js')])).toEqual([
      { text: 'ab', role: 'keyword' }
    ])
    const doubled = [token(0, 'keyword.js'), token(0, 'number.js'), token(1, '')]
    expect(spansFor('ab', doubled)).toEqual([
      { text: 'a', role: 'number' },
      { text: 'b', role: '' }
    ])
  })

  it('is one plain run where every token starts past its end', () => {
    expect(spansFor('ab', [token(5, 'keyword.js')])).toEqual([{ text: 'ab', role: '' }])
  })
})

interface Script extends Tokenizer {
  readonly warmed: string[]
  readonly asked: string[]
  // How many answers come back untyped before the grammar has landed.
  coldAnswers: number
  isBroken: boolean
}

// A tokenizer that types every word as a keyword once its grammar is in.
function scriptedTokenizer(coldAnswers = 0): Script {
  const script: Script = {
    warmed: [],
    asked: [],
    coldAnswers,
    isBroken: false,
    warm: (language): void => {
      script.warmed.push(language)
      if (language.startsWith('unknown')) throw new Error('no such language')
    },
    tokenize: (body, language) => {
      script.asked.push(language)
      if (script.isBroken) throw new Error('tokenizer broke')
      const isCold = script.asked.length <= script.coldAnswers
      return body.split('\n').map(() => [token(0, isCold ? '' : 'keyword.x')])
    }
  }
  return script
}

const KEYWORD_LINES = [[{ text: 'one', role: 'keyword' }], [{ text: 'two', role: 'keyword' }]]
const PLAIN_LINES = [[{ text: 'one', role: '' }], [{ text: 'two', role: '' }]]

describe('the lines of a text, coloured', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('are plain at once for no language and for plain text, and nothing is asked', () => {
    const tokenizer = scriptedTokenizer()
    const none = highlightedCode(
      () => 'one\ntwo',
      () => '',
      tokenizer
    )
    const plain = highlightedCode(
      () => 'one\ntwo',
      () => 'plaintext',
      tokenizer
    )
    expect([none.lines.value, plain.lines.value]).toEqual([PLAIN_LINES, PLAIN_LINES])
    expect([none.isSettled.value, plain.isSettled.value]).toEqual([true, true])
    expect([tokenizer.warmed, tokenizer.asked]).toEqual([[], []])
  })

  it('are coloured at once where the grammar is already in', () => {
    const tokenizer = scriptedTokenizer()
    const code = highlightedCode(
      () => 'one\ntwo',
      () => 'warm-json',
      tokenizer
    )
    expect(code.lines.value).toEqual(KEYWORD_LINES)
    expect(code.isSettled.value).toBe(true)
    expect([tokenizer.warmed, tokenizer.asked]).toEqual([['warm-json'], ['warm-json']])
  })

  it('are plain until a cold grammar lands, asked again a little later each time', () => {
    const tokenizer = scriptedTokenizer(3)
    const code = highlightedCode(
      () => 'one\ntwo',
      () => 'cold-sql',
      tokenizer
    )
    expect([code.lines.value, code.isSettled.value]).toEqual([PLAIN_LINES, false])
    vi.advanceTimersByTime(0)
    expect(tokenizer.asked).toHaveLength(2)
    vi.advanceTimersByTime(29)
    expect(tokenizer.asked).toHaveLength(2)
    vi.advanceTimersByTime(1)
    expect([tokenizer.asked.length, code.isSettled.value]).toEqual([3, false])
    vi.advanceTimersByTime(90)
    expect([code.lines.value, code.isSettled.value]).toEqual([KEYWORD_LINES, true])
    vi.advanceTimersByTime(5000)
    expect(tokenizer.asked).toHaveLength(4)
  })

  it('give up on a grammar that never lands, after six tries', () => {
    const tokenizer = scriptedTokenizer(Infinity)
    const code = highlightedCode(
      () => 'one\ntwo',
      () => 'never-go',
      tokenizer
    )
    vi.advanceTimersByTime(0 + 30 + 90 + 200 + 399)
    expect([tokenizer.asked.length, code.isSettled.value]).toEqual([5, false])
    vi.advanceTimersByTime(1)
    expect([tokenizer.asked.length, code.isSettled.value]).toEqual([6, true])
    expect(code.lines.value).toEqual(PLAIN_LINES)
  })

  it('are plain where the tokenizer breaks, or has nothing to give', () => {
    const broken = Object.assign(scriptedTokenizer(), { isBroken: true })
    const code = highlightedCode(
      () => 'one\ntwo',
      () => 'broken-php',
      broken
    )
    expect([code.lines.value, code.isSettled.value]).toEqual([PLAIN_LINES, false])
    vi.advanceTimersByTime(1000)
    expect(code.isSettled.value).toBe(true)
    const silent = { ...scriptedTokenizer(), tokenize: (): null => null }
    expect(
      highlightedCode(
        () => 'one\ntwo',
        () => 'silent-go',
        silent
      ).lines.value
    ).toEqual(PLAIN_LINES)
  })

  it('are still coloured where a language cannot be warmed', () => {
    const tokenizer = scriptedTokenizer()
    const code = highlightedCode(
      () => 'one\ntwo',
      () => 'unknown-lang',
      tokenizer
    )
    expect(code.lines.value).toEqual(KEYWORD_LINES)
  })

  it('warm a language once, however many texts are coloured in it', () => {
    const tokenizer = scriptedTokenizer()
    highlightedCode(
      () => 'one',
      () => 'once-yaml',
      tokenizer
    )
    highlightedCode(
      () => 'two',
      () => 'once-yaml',
      tokenizer
    )
    expect(tokenizer.warmed).toEqual(['once-yaml'])
  })

  it('follow the text and the language as they change', async () => {
    const tokenizer = scriptedTokenizer()
    const [text, language] = [ref('one\ntwo'), ref('follow-css')]
    const code = highlightedCode(
      () => text.value,
      () => language.value,
      tokenizer
    )
    text.value = 'three'
    await nextTick()
    expect(code.lines.value).toEqual([[{ text: 'three', role: 'keyword' }]])
    language.value = 'plaintext'
    await nextTick()
    expect(code.lines.value).toEqual([[{ text: 'three', role: '' }]])
  })

  it('drop the tries still to come when the text changes under them', async () => {
    const tokenizer = scriptedTokenizer(Infinity)
    const text = ref('one\ntwo')
    const code = highlightedCode(
      () => text.value,
      () => 'stale-rust',
      tokenizer
    )
    vi.advanceTimersByTime(30)
    const askedBefore = tokenizer.asked.length
    text.value = 'three'
    await nextTick()
    expect(code.isSettled.value).toBe(false)
    expect(tokenizer.asked).toHaveLength(askedBefore + 1)
    vi.advanceTimersByTime(0 + 30 + 90 + 200 + 400)
    expect(tokenizer.asked).toHaveLength(askedBefore + 6)
    expect(code.lines.value).toEqual([[{ text: 'three', role: '' }]])
  })
})
