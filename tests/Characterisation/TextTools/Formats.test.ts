import { describe, expect, it } from 'vitest'
import { createTranslator } from '../../../src/Shared/I18n/createTranslator'
import {
  FORMAT_TYPES,
  detectTextFormat,
  formatAs,
  formatJson,
  formatSql,
  formatXml,
  suggestedFormatType,
  validateJson,
  validateSql,
  validateXml
} from './subject'

const translate = createTranslator('en')

describe('JSON validity', () => {
  it('rejects malformed JSON with the engine message', () => {
    const outcome = validateJson('{bad}')
    expect(outcome.isValid).toBe(false)
    expect(outcome.error).toMatch(/JSON/)
  })

  it('reports the line and column of a single-line error', () => {
    expect(validateJson('{"a": 1,}')).toMatchObject({ isValid: false, line: 1, column: 9 })
  })

  it('reports the line and column of a multi-line error', () => {
    expect(validateJson('{\n  "a": 1,\n  "b": 2,\n}')).toMatchObject({
      isValid: false,
      line: 4,
      column: 1
    })
    expect(validateJson('{\n  "a": 1,\n  "b" 2\n}')).toMatchObject({ line: 3, column: 7 })
  })

  it('gives no location when the engine names no position', () => {
    const outcome = validateJson('')
    expect(outcome.isValid).toBe(false)
    expect(outcome.line).toBeUndefined()
    expect(outcome.column).toBeUndefined()
  })

  it('accepts valid JSON', () => {
    expect(validateJson('{"a":1}')).toEqual({ isValid: true })
    expect(validateJson('[]')).toEqual({ isValid: true })
    expect(validateJson('1')).toEqual({ isValid: true })
  })

  it('throws when asked to format what does not parse', () => {
    expect(() => formatJson('{bad}')).toThrow()
  })

  it('pretty-prints with two spaces', () => {
    expect(formatJson('{"a":1,"b":[1,2]}')).toBe('{\n  "a": 1,\n  "b": [\n    1,\n    2\n  ]\n}')
  })
})

describe('XML validity', () => {
  it('rejects a mismatched closing tag, at the closing tag', () => {
    expect(validateXml('<a><b></c></a>')).toEqual({
      isValid: false,
      error: 'Mismatched closing tag </c> (expected </b>)',
      line: 1,
      column: 7
    })
  })

  it('rejects a closing tag with nothing open', () => {
    expect(validateXml('</a>')).toEqual({
      isValid: false,
      error: 'Mismatched closing tag </a>',
      line: 1,
      column: 1
    })
  })

  it('rejects an unclosed tag, at the innermost one', () => {
    expect(validateXml('<a><b>')).toEqual({
      isValid: false,
      error: 'Unclosed tag <b>',
      line: 1,
      column: 4
    })
  })

  it('locates a mismatch against the original text, not the stripped one', () => {
    expect(validateXml('<a>\n  <b></c>\n</a>')).toMatchObject({ line: 2, column: 6 })
    expect(validateXml('<a><!-- <b> -->\n<!-- x --><b></c></a>')).toMatchObject({
      line: 2,
      column: 14
    })
  })

  it('locates a repeated tag at its own occurrence', () => {
    expect(validateXml('<a>\n<b></b>\n<b></b>\n<b>\n</a>')).toMatchObject({
      error: 'Mismatched closing tag </a> (expected </b>)',
      line: 5,
      column: 1
    })
    expect(validateXml('<a>\n<b></b>\n<b>')).toMatchObject({
      error: 'Unclosed tag <b>',
      line: 3,
      column: 1
    })
  })

  it('rejects content with no elements at all', () => {
    expect(validateXml('<!-- just a comment -->')).toEqual({
      isValid: false,
      error: 'No XML elements found'
    })
    expect(validateXml('plain')).toEqual({ isValid: false, error: 'No XML elements found' })
    expect(validateXml('<1a></1a>')).toEqual({ isValid: false, error: 'No XML elements found' })
  })

  it('accepts well-formed XML, self-closing and nested tags included', () => {
    expect(validateXml('<a><b/><c>text</c></a>')).toEqual({ isValid: true })
    expect(validateXml('<a x="1"><b y="2" /></a>')).toEqual({ isValid: true })
    expect(validateXml('<ns:a><_b.c-d/></ns:a>')).toEqual({ isValid: true })
  })

  it('ignores comments, CDATA, declarations and a doctype when scanning tags', () => {
    expect(
      validateXml('<?xml version="1.0"?><a><!-- <fake> --><![CDATA[<also fake>]]></a>')
    ).toEqual({ isValid: true })
    expect(validateXml('<!doctype note><a><?pi <x> ?></a>')).toEqual({ isValid: true })
    expect(validateXml('<a><!-- one --><b/><!-- <c> --></a>')).toEqual({ isValid: true })
  })
})

describe('XML indentation', () => {
  it('reindents nested elements by depth', () => {
    expect(formatXml('<a><b><c>text</c></b></a>')).toBe('<a>\n  <b>\n    <c>text</c>\n  </b>\n</a>')
  })

  it('is stable on its own output', () => {
    const once = formatXml('<a><b>1</b><c>2</c></a>')
    expect(once).toBe('<a>\n  <b>1</b>\n  <c>2</c>\n</a>')
    expect(formatXml(once)).toBe(once)
  })

  it('keeps declarations and self-closing tags at their depth', () => {
    expect(formatXml('  <?xml version="1.0"?><!DOCTYPE a><a><b/><c></c></a>  ')).toBe(
      '<?xml version="1.0"?>\n<!DOCTYPE a>\n<a>\n  <b/>\n  <c>\n  </c>\n</a>'
    )
  })

  it('never indents below the left edge', () => {
    expect(formatXml('</a></b><c>')).toBe('</a>\n</b>\n<c>')
  })

  it('drops blank lines', () => {
    expect(formatXml('<a>\n\n   \n<b/>\n</a>')).toBe('<a>\n  <b/>\n</a>')
  })
})

describe('sniffing a format', () => {
  it('finds nothing in empty or plain text', () => {
    expect(detectTextFormat('')).toBeNull()
    expect(detectTextFormat('   ')).toBeNull()
    expect(detectTextFormat('just some text')).toBeNull()
  })

  it('does not flag text that merely opens with a bracket or an angle', () => {
    expect(
      detectTextFormat('[2026-07-24T05:42:54Z] [renderer] TextModel disposed\n  at foo')
    ).toBeNull()
    expect(detectTextFormat('[INFO] starting up')).toBeNull()
    expect(detectTextFormat('<3 you too')).toBeNull()
    expect(detectTextFormat('{ not closed ]')).toBeNull()
    expect(detectTextFormat('[ not closed }')).toBeNull()
  })

  it('does not treat an HTML document as XML', () => {
    const html =
      '<!DOCTYPE html>\n<html>\n<head><meta charset="utf-8"><title>Hi</title></head>\n<body><br><img src="x"></body>\n</html>'
    expect(detectTextFormat(html)).toBeNull()
    expect(detectTextFormat('<html><head><meta></head></html>')).toBeNull()
    expect(detectTextFormat('<HTML lang="en"><meta></HTML>')).toBeNull()
    expect(detectTextFormat('<!doctype HTML><HTML></HTML>')).toBeNull()
  })

  it('still treats an XHTML document as XML', () => {
    const xhtml =
      '<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Strict//EN" "x.dtd">\n<html><head><title>t</title></head></html>'
    expect(detectTextFormat(xhtml)).toEqual({ kind: 'xml', isValid: true })
    expect(detectTextFormat('<htmlish><a/></htmlish>')).toEqual({ kind: 'xml', isValid: true })
  })

  it('detects JSON, valid or not', () => {
    expect(detectTextFormat('{"a": 1}')).toEqual({ kind: 'json', isValid: true })
    expect(detectTextFormat('  [1, 2, 3]\n')).toEqual({ kind: 'json', isValid: true })
    expect(detectTextFormat('{"a": 1,}')).toMatchObject({ kind: 'json', isValid: false, line: 1 })
  })

  it('detects XML, valid or not', () => {
    expect(detectTextFormat(' <root><a>1</a></root> ')).toEqual({ kind: 'xml', isValid: true })
    expect(detectTextFormat('<root><a>1</root>')).toMatchObject({
      kind: 'xml',
      isValid: false,
      error: 'Mismatched closing tag </root> (expected </a>)'
    })
  })
})

describe('SQL validity', () => {
  it('rejects an empty statement', () => {
    expect(validateSql('   ')).toEqual({ isValid: false, error: 'Empty statement' })
  })

  it('requires a leading statement keyword', () => {
    expect(validateSql('hello world')).toEqual({
      isValid: false,
      error: 'Does not start with a SQL statement keyword'
    })
    expect(validateSql('SELECTED rows')).toMatchObject({ isValid: false })
    expect(validateSql('x SELECT 1')).toMatchObject({ isValid: false })
  })

  it('flags unbalanced parentheses in either direction', () => {
    expect(validateSql('SELECT * FROM t WHERE a = (1')).toEqual({
      isValid: false,
      error: 'Unbalanced parentheses'
    })
    expect(validateSql('SELECT 1) FROM (t')).toEqual({
      isValid: false,
      error: 'Unbalanced parentheses'
    })
    expect(validateSql('SELECT (1)) FROM t')).toMatchObject({ isValid: false })
  })

  it('flags an unbalanced quote, ignoring those inside balanced strings', () => {
    expect(validateSql("SELECT 'oops FROM t")).toEqual({
      isValid: false,
      error: 'Unbalanced quote'
    })
    expect(validateSql('SELECT "oops FROM t')).toEqual({
      isValid: false,
      error: 'Unbalanced quote'
    })
    expect(validateSql("SELECT 'it''s (' FROM t")).toEqual({ isValid: true })
    expect(validateSql('SELECT "a "" )" FROM t')).toEqual({ isValid: true })
  })

  it.each([
    'WITH',
    'select',
    'INSERT',
    'UPDATE',
    'DELETE',
    'CREATE',
    'ALTER',
    'DROP',
    'TRUNCATE',
    'MERGE',
    'EXPLAIN',
    'BEGIN',
    'COMMIT',
    'ROLLBACK'
  ])('accepts a statement that starts with %s', (keyword) => {
    expect(validateSql(`  ${keyword} (x)`)).toEqual({ isValid: true })
  })
})

describe('SQL formatting', () => {
  it('breaks clauses onto their own lines and upper-cases keywords', () => {
    expect(formatSql('select a,b from users where a > 1 order by a desc')).toBe(
      'SELECT a, b\nFROM users\nWHERE a > 1\nORDER BY a DESC'
    )
  })

  it('indents joins and boolean conditions', () => {
    expect(
      formatSql('select * from a join b on a.id = b.id where x = 1 and y = 2 or z is null')
    ).toBe('SELECT *\nFROM a\n  JOIN b\n  ON a.id = b.id\nWHERE x = 1\n  AND y = 2\n  OR z IS NULL')
  })

  it('never rewrites the contents of a string or a quoted identifier', () => {
    expect(formatSql('select \'from where  and\' as note, "or  on" from t')).toBe(
      'SELECT \'from where  and\' AS note, "or  on"\nFROM t'
    )
    expect(formatSql("select 'it''s , fine' from t")).toBe("SELECT 'it''s , fine'\nFROM t")
  })

  it('keeps a multi-word keyword whole across any whitespace', () => {
    expect(formatSql('select a from t group   by a\nunion  all select b from u')).toBe(
      'SELECT a\nFROM t\nGROUP BY a\nUNION ALL\nSELECT b\nFROM u'
    )
    expect(formatSql('select * from a left\n join b on 1=1 full outer join c on 2=2')).toBe(
      'SELECT *\nFROM a\n  LEFT JOIN b\n  ON 1=1\n  FULL OUTER JOIN c\n  ON 2=2'
    )
  })

  it('tidies commas and the closing semicolon', () => {
    expect(formatSql('insert into t (a ,b) values (1 , 2)  ;  ')).toBe(
      'INSERT INTO t (a, b)\nVALUES (1, 2);'
    )
  })

  it('handles the write statements', () => {
    expect(formatSql('update t set a = 1 where id = 2 returning id')).toBe(
      'UPDATE t\nSET a = 1\nWHERE id = 2\nRETURNING id'
    )
    expect(formatSql('delete from t where a in (1,2) limit 5 offset 1')).toBe(
      'DELETE FROM t\nWHERE a IN (1, 2)\nLIMIT 5\nOFFSET 1'
    )
  })

  it('upper-cases a keyword only as a whole word', () => {
    expect(formatSql('select counter, max(android) from origins having min(x) > 0')).toBe(
      'SELECT counter, MAX(android)\nFROM origins\nHAVING MIN(x) > 0'
    )
  })

  it('formats nothing into nothing', () => {
    expect(formatSql('   ')).toBe('')
  })
})

describe('formatting by type', () => {
  it('offers the three formatters, each with a catalogue label', () => {
    expect(FORMAT_TYPES.map((type) => type.id)).toEqual(['json', 'xml', 'sql'])
    for (const type of FORMAT_TYPES) expect(translate(type.labelKey)).not.toBe(type.labelKey)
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

  it('formats each type', () => {
    expect(formatAs('json', '{"a":[1,2]}')).toEqual({
      ok: true,
      text: '{\n  "a": [\n    1,\n    2\n  ]\n}'
    })
    expect(formatAs('xml', '<a><b>1</b></a>')).toEqual({ ok: true, text: '<a>\n  <b>1</b>\n</a>' })
    expect(formatAs('sql', 'select id from users where id = 1')).toEqual({
      ok: true,
      text: 'SELECT id\nFROM users\nWHERE id = 1'
    })
  })

  it("starts on the snippet's own language when that can be formatted", () => {
    expect(suggestedFormatType('xml', '{"a":1}')).toBe('xml')
    expect(suggestedFormatType('sql', '<a/>')).toBe('sql')
    expect(suggestedFormatType('json', 'select 1')).toBe('json')
  })

  it('otherwise goes by what the content looks like, falling back to JSON', () => {
    expect(suggestedFormatType('plaintext', '  {"a":1}')).toBe('json')
    expect(suggestedFormatType('markdown', '[1,2]')).toBe('json')
    expect(suggestedFormatType('claude', '\n<note>hi</note>')).toBe('xml')
    expect(suggestedFormatType('plaintext', 'hello')).toBe('json')
    expect(suggestedFormatType(undefined, '')).toBe('json')
  })
})
