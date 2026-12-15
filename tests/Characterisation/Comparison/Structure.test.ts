import { describe, expect, it } from 'vitest'
import {
  MAX_TREE_DEPTH,
  MAX_TREE_ROWS,
  type TreeRow,
  isTreeSide,
  pairDiff,
  keysUnder,
  parsedTree,
  structureDiff,
  structuredKind,
  treeComparable,
  visibleRows
} from './structureSubject'

const rowsOf = (left: unknown, right: unknown): TreeRow[] => structureDiff(left, right).rows

const marks = (left: unknown, right: unknown): string[] =>
  rowsOf(left, right).map((row) => `${row.path ?? '(root)'}:${row.status}`)

const side = (name: string, content: unknown): { name: string; content: unknown } => ({
  name,
  content
})

const nestedMap = (levels: number, leaf: unknown): unknown => {
  let held = leaf
  for (let level = 0; level < levels; level += 1) held = { a: held }
  return held
}

const wide = (count: number, shift = 0): Record<string, number> =>
  Object.fromEntries(
    Array.from({ length: count }, (_unused, key) => [`k${key.toString()}`, key + shift])
  )

const typesAt = (left: unknown, right: unknown): unknown[] => {
  const [row] = rowsOf({ at: left }, { at: right })
  return [row?.status, row?.leftType, row?.rightType]
}

describe('reading a structured text', () => {
  it('reads JSON into a plain value, and says why it could not', () => {
    expect(parsedTree('{"a":1}', 'json')).toEqual({ tree: { a: 1 } })
    expect(parsedTree('null', 'json')).toEqual({ tree: null })
    expect(parsedTree('{"a":', 'json').error).toMatch(/JSON/u)
    expect(parsedTree('{"a":', 'json').tree).toBeUndefined()
  })

  it('reads YAML into the values JSON would give, and an empty one as null', () => {
    expect(parsedTree('a: 1\nb:\n  - x\n  - y\n', 'yaml')).toEqual({
      tree: { a: 1, b: ['x', 'y'] }
    })
    expect(parsedTree('', 'yaml')).toEqual({ tree: null })
    expect(parsedTree('a: [1, 2\n', 'yaml').error).toBeTruthy()
  })

  it('refuses a YAML alias bomb and does not expand it', () => {
    const bomb = [
      'a: &a ["x","x","x","x","x","x","x","x","x"]',
      'b: &b [*a,*a,*a,*a,*a,*a,*a,*a,*a]',
      'c: &c [*b,*b,*b,*b,*b,*b,*b,*b,*b]',
      'd: &d [*c,*c,*c,*c,*c,*c,*c,*c,*c]',
      'e: [*d,*d,*d,*d,*d,*d,*d,*d,*d]'
    ].join('\n')
    expect(parsedTree(bomb, 'yaml').error).toBeTruthy()
  })

  it('reads XML under its root name: attributes as @name, sorted, and text as #text', () => {
    expect(parsedTree('<r id="1"><name>bro</name></r>', 'xml')).toEqual({
      tree: { r: { '@id': '1', name: 'bro' } }
    })
    const mixed = parsedTree('<r z="2" a="1">loose<i/></r>', 'xml').tree
    expect(mixed).toEqual({ r: { '@a': '1', '@z': '2', i: '', '#text': 'loose' } })
    expect(keysUnder(mixed, 'r')).toEqual(['@a', '@z', 'i', '#text'])
    expect(parsedTree('<r/>', 'xml')).toEqual({ tree: { r: '' } })
  })

  it('lists repeated child elements in their order, and keeps a single one bare', () => {
    expect(parsedTree('<r><i>a</i><j>x</j><i>b</i></r>', 'xml')).toEqual({
      tree: { r: { i: ['a', 'b'], j: 'x' } }
    })
  })

  it('reads an element named __proto__ as a key', () => {
    const { tree } = parsedTree('<r><__proto__>a</__proto__></r>', 'xml')
    expect(keysUnder(tree, 'r')).toEqual(['__proto__'])
  })

  it('says why XML could not be read, and names a format it does not know', () => {
    expect(parsedTree('<r><a></r>', 'xml').error).toBeTruthy()
    expect(parsedTree('', 'xml')).toEqual({ error: 'Nothing to parse.' })
    expect(parsedTree('a=1', 'toml')).toEqual({ error: 'Unsupported format: toml' })
  })
})

describe('the format two sides share', () => {
  it('is JSON or XML by what the text is, whatever the file is called', () => {
    expect(structuredKind(side('a.txt', '{"a":1}'), side('b', ' [1] '))).toBe('json')
    expect(structuredKind(side('a.xml', '<a/>'), side('b.txt', '<b/>'))).toBe('xml')
  })

  it('is YAML only for a .yaml or .yml name whose text parses', () => {
    expect(structuredKind(side('a.yaml', 'a: 1'), side('B.YML', 'a: 2'))).toBe('yaml')
    expect(structuredKind(side('a.yaml', 'a: ['), side('b.yaml', 'a: 1'))).toBeNull()
    expect(structuredKind(side('a.txt', 'a: 1'), side('b.txt', 'a: 2'))).toBeNull()
    expect(structuredKind(side('a.yamlx', 'a: 1'), side('b.yaml', 'a: 2'))).toBeNull()
  })

  it('is nothing when the sides differ, one is malformed, or one is missing', () => {
    expect(structuredKind(side('a.json', '{"a":1}'), side('b.xml', '<a/>'))).toBeNull()
    expect(structuredKind(side('a.yaml', 'a: 1'), side('b.json', '{"a":1}'))).toBeNull()
    expect(structuredKind(side('a.json', '{"a":'), side('b.json', '{"a":1}'))).toBeNull()
    expect(structuredKind(side('a.yaml', '{"a":'), side('b.yaml', '{"a":'))).toBeNull()
    expect(structuredKind(side('a.txt', 'hello'), side('b.txt', 'there'))).toBeNull()
    expect(structuredKind(null, side('b.json', '{}'))).toBeNull()
    expect(structuredKind(null, null)).toBeNull()
  })
})

describe('what counts as a change', () => {
  it('is not key order', () => {
    expect(structureDiff({ a: 1, b: 2 }, { b: 2, a: 1 })).toEqual({
      rows: [
        {
          depth: 0,
          label: 'a',
          path: 'a',
          parent: null,
          status: 'same',
          isContainer: false,
          left: '1',
          right: '1',
          leftType: 'number',
          rightType: 'number'
        },
        {
          depth: 0,
          label: 'b',
          path: 'b',
          parent: null,
          status: 'same',
          isContainer: false,
          left: '2',
          right: '2',
          leftType: 'number',
          rightType: 'number'
        }
      ],
      hiddenCount: 0,
      stats: { added: 0, removed: 0, changed: 0 }
    })
  })

  it('is a value that differs, shown as JSON would write each side', () => {
    expect(rowsOf({ port: 8080, name: 'a' }, { port: 9090, name: 'b' })).toMatchObject([
      { path: 'name', status: 'changed', left: '"a"', right: '"b"' },
      { path: 'port', status: 'changed', left: '8080', right: '9090' }
    ])
  })

  it('is a type that differs, named for each side', () => {
    expect(typesAt(8080, '8080')).toEqual(['changed', 'number', 'string'])
    expect(typesAt(null, false)).toEqual(['changed', 'null', 'boolean'])
    expect(typesAt([1], { a: 1 })).toEqual(['changed', 'array', 'object'])
  })

  it('is a key only one side has', () => {
    expect(rowsOf({ keep: 1, gone: 2 }, { keep: 1, fresh: 3 })).toEqual([
      {
        depth: 0,
        label: 'fresh',
        path: 'fresh',
        parent: null,
        status: 'added',
        isContainer: false,
        left: undefined,
        right: '3'
      },
      {
        depth: 0,
        label: 'gone',
        path: 'gone',
        parent: null,
        status: 'removed',
        isContainer: false,
        left: '2',
        right: undefined
      },
      {
        depth: 0,
        label: 'keep',
        path: 'keep',
        parent: null,
        status: 'same',
        isContainer: false,
        left: '1',
        right: '1',
        leftType: 'number',
        rightType: 'number'
      }
    ])
  })

  it('goes into nested maps, each row carrying its depth, path and parent', () => {
    expect(rowsOf({ db: { host: 'a', port: 1 } }, { db: { host: 'b', port: 1 } })).toMatchObject([
      { depth: 0, label: 'db', path: 'db', parent: null, status: 'same', isContainer: true },
      { depth: 1, label: 'host', path: 'db.host', parent: 'db', status: 'changed' },
      { depth: 1, label: 'port', path: 'db.port', parent: 'db', status: 'same' }
    ])
    expect(rowsOf({ db: {} }, { db: {} })[0]).toEqual({
      depth: 0,
      label: 'db',
      path: 'db',
      parent: null,
      status: 'same',
      isContainer: true
    })
  })

  it('marks a whole subtree that came or went, its children included, keys in order', () => {
    expect(rowsOf({}, { db: { port: 1, host: ['a'] } })).toEqual([
      { depth: 0, label: 'db', path: 'db', parent: null, status: 'added', isContainer: true },
      {
        depth: 1,
        label: 'host',
        path: 'db.host',
        parent: 'db',
        status: 'added',
        isContainer: true
      },
      {
        depth: 2,
        label: '0',
        path: 'db.host.0',
        parent: 'db.host',
        status: 'added',
        isContainer: false,
        left: undefined,
        right: '"a"'
      },
      {
        depth: 1,
        label: 'port',
        path: 'db.port',
        parent: 'db',
        status: 'added',
        isContainer: false,
        left: undefined,
        right: '1'
      }
    ])
    expect(marks({ db: { host: 'a' } }, {})).toEqual(['db:removed', 'db.host:removed'])
  })

  it('calls a map replaced by a scalar, or by a list, one change and does not merge them', () => {
    expect(rowsOf({ db: { host: 'a' } }, { db: 'off' })).toEqual([
      {
        depth: 0,
        label: 'db',
        path: 'db',
        parent: null,
        status: 'changed',
        isContainer: true,
        left: '',
        right: '"off"',
        leftType: 'object',
        rightType: 'string'
      }
    ])
    expect(marks({ db: { a: 1 } }, { db: [1] })).toEqual(['db:changed'])
  })

  it('counts each difference once', () => {
    const { stats } = structureDiff(
      { same: 1, gone: 2, moved: { x: 1 } },
      { same: 1, added: 3, moved: { x: 2 } }
    )
    expect(stats).toEqual({ added: 1, removed: 1, changed: 1 })
  })

  it('reports a document that is only a scalar as its one row', () => {
    expect(structureDiff(1, 2)).toEqual({
      rows: [
        {
          depth: -1,
          label: '',
          path: null,
          parent: null,
          status: 'changed',
          isContainer: false,
          left: '1',
          right: '2',
          leftType: 'number',
          rightType: 'number'
        }
      ],
      hiddenCount: 0,
      stats: { added: 0, removed: 0, changed: 1 }
    })
    expect(structureDiff({}, {}).rows).toEqual([])
    expect(marks({ a: 1 }, 'x')).toEqual([])
  })
})

describe('lists', () => {
  it('keep their order: two items swapped is a change', () => {
    expect(marks([1, 2], [2, 1])).toEqual(['0:removed', '1:same', '2:added'])
  })

  it('align around an insertion or a removal and do not cascade', () => {
    expect(marks(['a', 'c'], ['a', 'b', 'c'])).toEqual(['0:same', '1:added', '2:same'])
    expect(marks(['a', 'b', 'c'], ['a', 'c'])).toEqual(['0:same', '1:removed', '2:same'])
    expect(marks(['a'], [])).toEqual(['0:removed'])
    expect(marks([], ['a', 'b'])).toEqual(['0:added', '1:added'])
  })

  it('take the left side first where either could move', () => {
    expect(marks(['a', 'b'], ['c', 'd'])).toEqual(['0:removed', '1:removed', '2:added', '3:added'])
    expect(marks(['x', 'a', 'b'], ['a', 'y', 'b'])).toEqual([
      '0:removed',
      '1:same',
      '2:added',
      '3:same'
    ])
  })

  it('tell items apart by their structure, whatever order their keys are in', () => {
    expect(marks([{ id: 1, on: true }], [{ on: true, id: 1 }])).toEqual([
      '0:same',
      '0.id:same',
      '0.on:same'
    ])
    expect(marks([{ id: 1 }], [{ id: 2 }])).toEqual([
      '0:removed',
      '0.id:removed',
      '1:added',
      '1.id:added'
    ])
  })

  it('give each row a path of its own, by its place in the merged list', () => {
    const paths = rowsOf(
      { a: [1, 2, 3], b: { c: [{ x: 1 }] } },
      { a: [1, 3, 4], b: { c: [{ x: 1 }, { x: 2 }] } }
    ).map((row) => row.path)
    expect(new Set(paths).size).toBe(paths.length)
    expect(paths).toEqual([
      'a',
      'a.0',
      'a.1',
      'a.2',
      'a.3',
      'b',
      'b.c',
      'b.c.0',
      'b.c.0.x',
      'b.c.1',
      'b.c.1.x'
    ])
  })
})

describe('paths', () => {
  it('escape a dot and a backslash in a key, so it cannot pass for nesting', () => {
    const rows = rowsOf({ 'a.b': 1, a: { b: 2 }, 'c\\d': 1 }, { 'a.b': 9, a: { b: 2 }, 'c\\d': 1 })
    expect(rows.map((row) => [row.label, row.path, row.parent, row.status])).toEqual([
      ['a', 'a', null, 'same'],
      ['b', 'a.b', 'a', 'same'],
      ['a.b', 'a\\.b', null, 'changed'],
      ['c\\d', 'c\\\\d', null, 'same']
    ])
  })

  it('keep a container held under an empty key', () => {
    expect(rowsOf({ '': { x: 1 } }, { '': { x: 2 } })).toMatchObject([
      { label: '', path: '', parent: null, isContainer: true },
      { label: 'x', path: '.x', parent: '', status: 'changed' }
    ])
  })
})

describe('very large and very deep documents', () => {
  it('hands back two hundred thousand rows at most, and counts the rest and every difference', () => {
    const count = MAX_TREE_ROWS + 500
    const told = structureDiff(wide(count), wide(count, 1))
    expect(MAX_TREE_ROWS).toBe(200_000)
    expect(told.rows).toHaveLength(MAX_TREE_ROWS)
    expect(told.hiddenCount).toBe(500)
    expect(told.stats.changed).toBe(count)
    expect(structureDiff(wide(10), wide(10, 1))).toMatchObject({
      hiddenCount: 0,
      stats: { changed: 10 }
    })
  })

  it('stops going deeper at two hundred levels, where a branch is read as a leaf', () => {
    expect(MAX_TREE_DEPTH).toBe(200)
    const told = structureDiff(nestedMap(1000, 1), nestedMap(1000, 2))
    expect(told.rows).toHaveLength(MAX_TREE_DEPTH + 1)
    expect(told.rows.at(-1)).toMatchObject({ depth: 200, isContainer: true, left: '', right: '' })
    expect(structureDiff(nestedMap(300, 1), nestedMap(300, 2))).toMatchObject({
      rows: { length: MAX_TREE_DEPTH + 1 },
      stats: { added: 0, removed: 0, changed: 1 }
    })
    expect(structureDiff(nestedMap(300, 1), nestedMap(300, 1)).rows.at(-1)?.status).toBe('same')
  })

  it('cannot tell two leaves apart two hundred levels below the last row', () => {
    expect(structureDiff(nestedMap(401, 1), nestedMap(401, 2)).stats.changed).toBe(0)
    expect(structureDiff(nestedMap(400, 1), nestedMap(400, 2)).stats.changed).toBe(1)
    expect(structureDiff({}, nestedMap(1000, 1)).rows).toHaveLength(MAX_TREE_DEPTH + 1)
  })

  it('does not overflow on a list nested as deep', () => {
    let deep: unknown[] = ['leaf']
    for (let level = 0; level < 1000; level += 1) deep = [deep]
    expect(structureDiff(deep, deep).stats).toEqual({ added: 0, removed: 0, changed: 0 })
  })
})

describe('the rows shown', () => {
  const { rows } = structureDiff(
    { db: { host: 'local', port: 1, pool: { size: 1 } }, other: { k: 'v' } },
    { db: { host: 'prod', port: 1, pool: { size: 2 } }, other: { k: 'v' } }
  )

  it('are what changed with the ancestors that place it', () => {
    expect(visibleRows(rows, false).map((row) => row.path)).toEqual([
      'db',
      'db.host',
      'db.pool',
      'db.pool.size'
    ])
  })

  it('are the same rows, untouched, when the whole document is asked for', () => {
    expect(visibleRows(rows, true)).toBe(rows)
  })

  it('follow the parent and not the look of a path, so a dotted key shows no sibling', () => {
    const dotted = rowsOf({ 'a.b': 1, a: { b: 2 } }, { 'a.b': 9, a: { b: 2 } })
    expect(visibleRows(dotted, false).map((row) => row.label)).toEqual(['a.b'])
  })

  it('are none where nothing changed', () => {
    expect(visibleRows(rowsOf({ a: { b: 1 } }, { a: { b: 1 } }), false)).toEqual([])
  })
})

describe('two loaded files as a tree comparison', () => {
  it('compares both in the format they share', () => {
    const told = pairDiff(side('a.json', '{"a":1}'), side('b.json', '{"a":2}'), 'json')
    expect(told?.stats).toEqual({ added: 0, removed: 0, changed: 1 })
    expect(pairDiff(side('a.yml', 'a: 1'), side('b.yml', 'a: 1'), 'yaml')?.stats.changed).toBe(0)
  })

  it('is nothing with no format, or where either side does not parse', () => {
    expect(pairDiff(side('a.json', '{}'), side('b.json', '{}'), null)).toBeNull()
    expect(pairDiff(side('a.json', '{'), side('b.json', '{}'), 'json')).toBeNull()
    expect(pairDiff(side('a.json', '{}'), side('b.json', '{'), 'json')).toBeNull()
  })

  it('reads a side as a tree only with a format and text to read', () => {
    expect(isTreeSide({ content: '{}' }, 'json')).toBe(true)
    for (const kind of [null, undefined, ''])
      expect(isTreeSide({ content: '{}' }, kind)).toBe(false)
    for (const file of [{}, { content: null }, { content: { rows: [] } }, null, undefined]) {
      expect(isTreeSide(file, 'json')).toBe(false)
    }
  })

  it('carries the parsed value, or the fault and never a value', () => {
    expect(treeComparable({ content: '{"a":1}' }, 'json')).toEqual({
      kind: 'tree',
      tree: { a: 1 }
    })
    expect(treeComparable({ content: '<r><a>1</a></r>' }, 'xml')).toEqual({
      kind: 'tree',
      tree: { r: { a: '1' } }
    })
    const failed = treeComparable({ content: '{not json' }, 'json')
    expect([failed.kind, typeof failed.error]).toEqual(['tree', 'string'])
    expect(failed.tree).toBeUndefined()
  })
})
