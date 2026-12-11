import { describe, expect, it } from 'vitest'
import { type LineChoices, type LinesOutcome, SORTS, transformLines } from './rendererSubject'

// The identity transform; each case overrides only what it exercises.
const IDENTITY: LineChoices = {
  splitBy: '',
  shouldTrim: false,
  shouldDropBlank: false,
  shouldDedupe: false,
  sort: 'none',
  find: '',
  replace: '',
  mode: 'text',
  isCaseInsensitive: false,
  prefix: '',
  suffix: '',
  separator: '\n'
}

const run = (text: string, changes: Partial<LineChoices> = {}): LinesOutcome =>
  transformLines(text, { ...IDENTITY, ...changes })

// Lines in and lines out, then repeats dropped and replacements made.
const count = (
  lines: number,
  kept: number,
  extras: readonly number[] = []
): LinesOutcome['count'] => ({
  in: lines,
  out: kept,
  dupes: extras[0] ?? 0,
  replaced: extras[1] ?? 0
})

describe('processing lines', () => {
  it('reports a bad regex and gives no output', () => {
    const outcome = run('anything\nmore', { find: '(', replace: 'x', mode: 'regex' })
    expect(outcome.error).toMatch(/^Invalid regular expression: /)
    expect(outcome.output).toBeUndefined()
    expect(outcome.count).toBeUndefined()
  })

  it('treats empty input as no lines, not one blank line', () => {
    expect(run('')).toEqual({ output: '', count: count(0, 0) })
  })

  it('is the identity with nothing asked', () => {
    expect(run('a\nb\nc')).toEqual({ output: 'a\nb\nc', count: count(3, 3) })
    expect(run('b\n\nb ')).toEqual({ output: 'b\n\nb ', count: count(3, 3) })
  })

  it('reads CRLF as one line break', () => {
    expect(run('a\r\nb\r\nc').output).toBe('a\nb\nc')
  })

  it('trims each line and leaves the spaces inside it', () => {
    expect(run('  a b  \n\tc\t', { shouldTrim: true }).output).toBe('a b\nc')
  })

  it('drops blank lines, and whitespace-only ones once trimmed', () => {
    expect(run('a\n\nb\n\n', { shouldDropBlank: true })).toEqual({
      output: 'a\nb',
      count: count(5, 2)
    })
    expect(run('a\n   \nb', { shouldDropBlank: true }).output).toBe('a\n   \nb')
    expect(run('a\n   \nb', { shouldTrim: true, shouldDropBlank: true }).output).toBe('a\nb')
  })

  it('drops repeats, keeping the first, and counts them', () => {
    expect(run('b\na\nb\nc\na', { shouldDedupe: true })).toEqual({
      output: 'b\na\nc',
      count: count(5, 3, [2])
    })
  })

  it('sorts each way, and numbers by size when natural', () => {
    expect(run('b\na\nc', { sort: 'asc' }).output).toBe('a\nb\nc')
    expect(run('b\na\nc', { sort: 'desc' }).output).toBe('c\nb\na')
    expect(run('item10\nitem2\nitem1', { sort: 'natural' }).output).toBe('item1\nitem2\nitem10')
    expect(run('item10\nitem2\nitem1', { sort: 'asc' }).output).toBe('item1\nitem10\nitem2')
    expect(run('item10\nitem2\nitem1', { sort: 'desc' }).output).toBe('item2\nitem10\nitem1')
  })

  it('finds literal text unless told otherwise', () => {
    expect(run('a.b\nc.d', { find: '.', replace: '_' }).output).toBe('a_b\nc_d')
    expect(run('a+b', { find: 'a+b', replace: 'x' }).output).toBe('x')
    expect(run('$1 off\n$1 more', { find: '$1', replace: 'X' }).output).toBe('X off\nX more')
    expect(run('price', { find: 'price', replace: '$&$1' }).output).toBe('$&$1')
  })

  it('counts the replacements made across every line', () => {
    expect(run('cat cat\ncat', { find: 'cat', replace: 'dog' }).count).toEqual(count(2, 2, [0, 3]))
    expect(run('cat', { find: 'dog', replace: 'x' }).count).toEqual(count(1, 1))
  })

  it('matches whole words only in word mode', () => {
    expect(run('cat category\ncat', { find: 'cat', replace: 'dog', mode: 'word' }).output).toBe(
      'dog category\ndog'
    )
    expect(run('a.b axb', { find: 'a.b', replace: 'y', mode: 'word' }).output).toBe('y axb')
    expect(run('cat', { find: 'cat', replace: '$&!', mode: 'word' }).output).toBe('$&!')
  })

  it('supports groups in regex mode, with anchors on each line', () => {
    expect(
      run('John Smith\nAda Lovelace', {
        find: String.raw`(\w+) (\w+)`,
        replace: '$2, $1',
        mode: 'regex'
      }).output
    ).toBe('Smith, John\nLovelace, Ada')
    expect(run('a1\nb2', { find: '^.', replace: 'X', mode: 'regex' }).output).toBe('X1\nX2')
  })

  it('ignores case when asked, in every mode', () => {
    const insensitive = { find: 'foo', replace: 'x', isCaseInsensitive: true }
    expect(run('Foo foo FOO', insensitive).output).toBe('x x x')
    expect(run('Foo foo', { find: 'foo', replace: 'x' }).output).toBe('Foo x')
    expect(run('Foo food', { ...insensitive, mode: 'word' }).output).toBe('x food')
    expect(run('Foo', { ...insensitive, mode: 'regex' }).output).toBe('x')
  })

  it('wraps each line and joins with any separator', () => {
    expect(run('a\nb', { prefix: '"', suffix: '"' }).output).toBe('"a"\n"b"')
    expect(run('a\nb\nc', { separator: ', ' }).output).toBe('a, b, c')
  })

  it('also splits each line on a delimiter', () => {
    expect(run('a, b, c', { splitBy: ', ' })).toEqual({ output: 'a\nb\nc', count: count(3, 3) })
    expect(run('a, b\nc, d', { splitBy: ', ' }).output).toBe('a\nb\nc\nd')
  })

  it('works in order: trim, replace, drop blanks, dedupe, sort, wrap, join', () => {
    expect(
      run(' b \na\n b \ndrop\n', {
        shouldTrim: true,
        find: 'drop',
        replace: '',
        shouldDropBlank: true,
        shouldDedupe: true,
        sort: 'asc',
        prefix: '[',
        suffix: ']',
        separator: '|'
      })
    ).toEqual({ output: '[a]|[b]', count: count(5, 2, [1, 1]) })
  })

  it('builds a quoted list from a messy paste', () => {
    expect(
      run('  1a2b  \n3c4d\n\n1a2b\n5e6f  ', {
        shouldTrim: true,
        shouldDropBlank: true,
        shouldDedupe: true,
        prefix: '"',
        suffix: '"',
        separator: ',\n'
      })
    ).toEqual({ output: '"1a2b",\n"3c4d",\n"5e6f"', count: count(5, 3, [1]) })
  })

  it('offers four sorts', () => {
    expect(SORTS).toEqual(['none', 'asc', 'desc', 'natural'])
  })
})
