import { describe, expect, it } from 'vitest'
import {
  type XmlNode,
  jsonPath,
  parseXml,
  sortDeep,
  stringifyJson,
  stringifyXml,
  xpath
} from './subject'

// JSON inside JSON, XML and HTML held as strings, unicode, a big number,
// empties, and keys with dots and spaces.
const PAYLOAD = {
  id: 1,
  name: 'Ünîcødé ☃ "quoted" \\slash\\',
  active: true,
  ratio: 2.71,
  big: 9007199254740991,
  nothing: null,
  empty: {},
  none: [],
  tags: ['b', 'a', 'c'],
  payload: '{"nested":{"x":1,"y":[2,3]},"ok":true}',
  xml: '<note type="reminder"><to>Tove</to><from>Jani</from></note>',
  html: '<div class="x">a &amp; b</div>',
  entries: [
    { id: 10, name: 'alpha' },
    { id: 20, name: 'beta', meta: { id: 21 } }
  ],
  'weird.key': 'has a dot',
  'a b': 'space key'
}

const matchesAt = (path: string): unknown => jsonPath(PAYLOAD, path).matches

describe('JSON paths', () => {
  it.each(['$[bad', '$.a b', '$..', '$.items[-1]', '$[1.5]', "$['open", '$ . a', '$.a.'])(
    'reports %j as unsupported',
    (path) => {
      expect(jsonPath(PAYLOAD, path)).toEqual({ error: 'Unsupported path.' })
    }
  )

  it('finds nothing for a missing key or an index out of range', () => {
    expect(matchesAt('$.missing')).toEqual([])
    expect(matchesAt('$.entries[9]')).toEqual([])
    expect(matchesAt('$.entries[2]')).toEqual([])
    expect(matchesAt('$.tags.b')).toEqual([])
    expect(matchesAt('$.id[0]')).toEqual([])
    expect(matchesAt('$.nothing.x')).toEqual([])
    expect(matchesAt('$.id.*')).toEqual([])
  })

  it('does not dive into a string that merely looks like JSON', () => {
    expect(matchesAt('$.payload')).toEqual([PAYLOAD.payload])
    expect(matchesAt('$.payload.nested')).toEqual([])
    expect(matchesAt('$.payload[0]')).toEqual([])
    expect(matchesAt('$.payload..nested')).toEqual([])
  })

  it('does not read an inherited key as a child', () => {
    expect(matchesAt('$.entries.length')).toEqual([])
    expect(matchesAt('$.toString')).toEqual([])
    expect(matchesAt('$.constructor')).toEqual([])
  })

  it('walks child keys, indices and the root', () => {
    expect(matchesAt('$.name')).toEqual([PAYLOAD.name])
    expect(matchesAt('name')).toEqual([PAYLOAD.name])
    expect(matchesAt('  $.entries[1].name  ')).toEqual(['beta'])
    expect(matchesAt('$.entries[0]')).toEqual([{ id: 10, name: 'alpha' }])
    expect(matchesAt('$')).toEqual([PAYLOAD])
    expect(matchesAt('')).toEqual([PAYLOAD])
    expect(matchesAt('[*]')).toHaveLength(Object.keys(PAYLOAD).length)
  })

  it('keeps a null and a false it finds', () => {
    expect(matchesAt('$.nothing')).toEqual([null])
    expect(jsonPath({ off: false, zero: 0 }, '$.*').matches).toEqual([false, 0])
  })

  it('takes a wildcard on arrays and objects', () => {
    expect(matchesAt('$.entries[*].id')).toEqual([10, 20])
    expect(matchesAt('$.tags[*]')).toEqual(['b', 'a', 'c'])
    expect(matchesAt('$.entries.*')).toEqual(PAYLOAD.entries)
    expect(matchesAt('$.entries[1].*')).toEqual([20, 'beta', { id: 21 }])
  })

  it('gathers a key from every depth', () => {
    expect(matchesAt('$..id')).toEqual([1, 10, 20, 21])
    expect(matchesAt('$.entries..id')).toEqual([10, 20, 21])
    expect(matchesAt('$..meta.id')).toEqual([21])
    expect(jsonPath([[{ deep: 1 }], { deep: { deep: 2 } }], '$..deep').matches).toEqual([
      1,
      { deep: 2 },
      2
    ])
  })

  it('reads a key that contains a dot or a space through brackets', () => {
    expect(matchesAt("$['weird.key']")).toEqual(['has a dot'])
    expect(matchesAt('$["a b"]')).toEqual(['space key'])
    expect(jsonPath({ '': 'blank' }, "$['']").matches).toEqual(['blank'])
  })
})

describe('JSON output', () => {
  it('writes nothing for an undefined tree', () => {
    expect(stringifyJson(undefined)).toBe('')
    expect(stringifyJson(undefined, 'minify')).toBe('')
  })

  it.each(['pretty', 'minify', 'sort'] as const)('round-trips every shape in %s', (mode) => {
    expect(JSON.parse(stringifyJson(PAYLOAD, mode))).toEqual(PAYLOAD)
  })

  it('minifies without whitespace and indents by two otherwise', () => {
    const tree = { b: [1, { d: 1, c: 2 }], a: null }
    expect(stringifyJson(tree, 'minify')).toBe('{"b":[1,{"d":1,"c":2}],"a":null}')
    expect(stringifyJson(tree)).toBe(
      '{\n  "b": [\n    1,\n    {\n      "d": 1,\n      "c": 2\n    }\n  ],\n  "a": null\n}'
    )
    expect(stringifyJson(tree, 'sort')).toBe(
      '{\n  "a": null,\n  "b": [\n    1,\n    {\n      "c": 2,\n      "d": 1\n    }\n  ]\n}'
    )
  })

  it('sorts object keys at every depth and leaves arrays in order', () => {
    expect(JSON.stringify(sortDeep({ b: 1, a: [{ d: 1, c: [3, 1, 2] }], '': 0 }))).toBe(
      '{"":0,"a":[{"c":[3,1,2],"d":1}],"b":1}'
    )
  })

  it('returns a scalar as it is', () => {
    expect(sortDeep(null)).toBeNull()
    expect(sortDeep('text')).toBe('text')
    expect(sortDeep(0)).toBe(0)
    expect(sortDeep(false)).toBe(false)
  })
})

// Attributes, nested elements, repeated siblings, an entity, CDATA and a
// namespace prefix.
const CATALOG = `<?xml version="1.0"?>
<catalog xmlns:dc="http://purl.org/dc/elements/1.1/" count="3">
  <book id="b1" lang="en">
    <title>Dune</title>
    <year>1965</year>
    <dc:creator>Frank Herbert</dc:creator>
  </book>
  <book id="b2" lang="en">
    <title>Neuromancer &amp; other stories</title>
    <year>1984</year>
  </book>
  <book id="b3" lang="lt">
    <title><![CDATA[Raw <not a tag> text]]></title>
    <year>2001</year>
  </book>
</catalog>`

function rootOf(text: string): XmlNode {
  const { root } = parseXml(text)
  if (!root) throw new Error('the fixture did not parse')
  return root
}

const catalog = (): XmlNode => rootOf(CATALOG)

const leaf = (name: string, text: string): XmlNode => ({ name, attrs: [], children: [], text })

function namesAt(path: string): unknown {
  return xpath(catalog(), path).matches?.map((found) =>
    typeof found === 'string' ? found : found.name
  )
}

function textsAt(path: string): unknown {
  return xpath(catalog(), path).matches?.map((found) =>
    typeof found === 'string' ? found : found.text
  )
}

describe('parsing XML', () => {
  it('reports empty input', () => {
    expect(parseXml('   ')).toEqual({ error: 'Nothing to parse.' })
    expect(parseXml('')).toEqual({ error: 'Nothing to parse.' })
  })

  it('reports a mismatched tag with its location', () => {
    expect(parseXml('<a>\n  <b></c>\n</a>')).toEqual({
      error: 'Mismatched closing tag </c> (expected </b>)',
      line: 2,
      column: 6
    })
  })

  it('reports what the tag scan accepts and the parser refuses', () => {
    expect(parseXml('<a x=1></a>')).toEqual({ error: 'Could not parse this XML.' })
    expect(parseXml('<a></a><b></b>')).toEqual({ error: 'Could not parse this XML.' })
  })

  it('builds a tree of elements, attributes and text', () => {
    expect(rootOf('<a x="1" y="two"><b>one</b><c/>tail </a>')).toEqual({
      name: 'a',
      attrs: [
        ['x', '1'],
        ['y', 'two']
      ],
      children: [leaf('b', 'one'), leaf('c', '')],
      text: 'tail'
    })
  })

  it('joins the text around child elements', () => {
    expect(rootOf('<a> one <b/>two<![CDATA[ <3 ]]></a>').text).toBe('one two <3')
  })

  it('leaves comments and instructions out of the text', () => {
    expect(rootOf('<a>one<!-- note --><?pi x?>two</a>')).toEqual(leaf('a', 'onetwo'))
  })

  it('reads the catalogue', () => {
    const root = catalog()
    expect(root.name).toBe('catalog')
    expect(root.attrs).toContainEqual(['count', '3'])
    expect(root.children.map((book) => book.attrs)).toEqual([
      [
        ['id', 'b1'],
        ['lang', 'en']
      ],
      [
        ['id', 'b2'],
        ['lang', 'en']
      ],
      [
        ['id', 'b3'],
        ['lang', 'lt']
      ]
    ])
    expect(root.children[0]?.children.map((child) => child.name)).toEqual([
      'title',
      'year',
      'dc:creator'
    ])
  })

  it('decodes entities and keeps CDATA as literal text', () => {
    expect(textsAt('//title')).toEqual([
      'Dune',
      'Neuromancer & other stories',
      'Raw <not a tag> text'
    ])
  })
})

describe('XML output', () => {
  it('writes nothing for empty input', () => {
    expect(stringifyXml('  ')).toBe('')
    expect(stringifyXml('', 'minify')).toBe('')
  })

  it('indents by default', () => {
    expect(stringifyXml('<a><b>1</b></a>')).toBe('<a>\n  <b>1</b>\n</a>')
    expect(stringifyXml('<a><b>1</b></a>', 'pretty')).toBe('<a>\n  <b>1</b>\n</a>')
  })

  it('minifies away the whitespace between tags without touching text', () => {
    expect(stringifyXml('  <a>\n  <b>hello  world</b>\n  <c/>\t<d/>\n</a>\n', 'minify')).toBe(
      '<a><b>hello  world</b><c/><d/></a>'
    )
  })
})

describe('XML paths', () => {
  it.each(['/cat//[[', '/a b', '/a/', '/a[0x]', '/1a', '/a[]', '/a/@'])(
    'reports %j as unsupported',
    (path) => {
      expect(xpath(catalog(), path)).toEqual({ error: 'Unsupported path.' })
    }
  )

  it('finds nothing when the root name does not match', () => {
    expect(xpath(catalog(), '/nope/book').matches).toEqual([])
    expect(xpath(catalog(), '/book').matches).toEqual([])
  })

  it('cannot step past an attribute', () => {
    expect(xpath(catalog(), '//book/@id/title').matches).toEqual([])
    expect(xpath(catalog(), '/@count/book').matches).toEqual([])
  })

  it('finds nothing past the last sibling', () => {
    expect(xpath(catalog(), '//book[9]').matches).toEqual([])
    expect(xpath(catalog(), '//book[4]').matches).toEqual([])
  })

  it('returns the root for an empty path', () => {
    expect(namesAt('')).toEqual(['catalog'])
    expect(namesAt('   ')).toEqual(['catalog'])
    expect(namesAt('/catalog')).toEqual(['catalog'])
    expect(namesAt('catalog')).toEqual(['catalog'])
    expect(namesAt('/*')).toEqual(['catalog'])
  })

  it('walks child steps from the root', () => {
    expect(namesAt('/catalog/book')).toEqual(['book', 'book', 'book'])
    expect(textsAt('/catalog/book/year')).toEqual(['1965', '1984', '2001'])
    expect(textsAt(' catalog/book/dc:creator ')).toEqual(['Frank Herbert'])
  })

  it('finds descendants at any depth, the root excluded', () => {
    expect(textsAt('//year')).toEqual(['1965', '1984', '2001'])
    expect(namesAt('//catalog')).toEqual([])
    expect(namesAt('//book//title')).toEqual(['title', 'title', 'title'])
    expect(namesAt('/catalog//dc:creator')).toEqual(['dc:creator'])
    expect(namesAt('//*')).toHaveLength(10)
  })

  it('counts an index from one, across the whole step', () => {
    expect(textsAt('//book[1]/title')).toEqual(['Dune'])
    expect(textsAt('//book[3]/year')).toEqual(['2001'])
    expect(textsAt('//title[2]')).toEqual(['Neuromancer & other stories'])
    expect(textsAt('/catalog/book[2]/year')).toEqual(['1984'])
    expect(namesAt('/catalog[2]')).toEqual(['catalog'])
  })

  it('selects attributes with @', () => {
    expect(xpath(catalog(), '//book/@id').matches).toEqual(['b1', 'b2', 'b3'])
    expect(xpath(catalog(), '/catalog/@count').matches).toEqual(['3'])
    expect(xpath(catalog(), '/@count').matches).toEqual(['3'])
    expect(xpath(catalog(), '//book[2]/@*').matches).toEqual(['b2', 'en'])
    expect(xpath(catalog(), '//@lang').matches).toEqual([])
    expect(xpath(catalog(), '//book/@missing').matches).toEqual([])
  })

  it('matches any element with *', () => {
    expect(namesAt('/catalog/*')).toEqual(['book', 'book', 'book'])
    expect(namesAt('//book[1]/*')).toEqual(['title', 'year', 'dc:creator'])
  })
})
