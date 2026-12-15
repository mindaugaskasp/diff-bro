import { describe, expect, it } from 'vitest'
import {
  CONVERT_TOOLS,
  type Listing,
  type Row,
  convertItems,
  dotTags,
  enterHintKey,
  isInlineEditable,
  isSelectableRow,
  rank,
  listedRows,
  rowMark,
  selectableIndex,
  snippetRows
} from './rulesSubject'

const languageOf = (entry: { language?: string }): string => entry.language ?? 'plaintext'
const ids = (listed: readonly Row[]): unknown[] => listed.map((row) => row['id'])
const shape = (listed: readonly Row[]): string[] =>
  listed.map((row) => (row['kind'] === 'label' ? `[${String(row['id'])}]` : String(row['id'])))

describe('the snippets of the library, as rows', () => {
  it('are the newest first, and the library is left in its own order', () => {
    const entries = [
      { id: 'a', name: 'older', createdAt: 1, language: 'sql' },
      { id: 'c', name: 'newest', createdAt: 3 },
      { id: 'b', name: 'newer', createdAt: 2, tags: ['work'] }
    ]
    expect(ids(snippetRows(entries, languageOf))).toEqual(['c', 'b', 'a'])
    expect(entries.map((entry) => entry.id)).toEqual(['a', 'c', 'b'])
  })

  it('carry what a row shows and what a search finds', () => {
    const entry = {
      id: 's1',
      name: 'cohort query',
      createdAt: 1,
      language: 'auto',
      tags: ['sql', 'work'],
      color: 'teal',
      favorite: true,
      secret: true,
      body: 'never carried'
    }
    expect(snippetRows([entry], () => 'sql')).toEqual([
      {
        kind: 'snippet',
        id: 's1',
        name: 'cohort query',
        tags: ['sql', 'work'],
        isSecret: true,
        color: 'teal',
        isFavorite: true,
        language: 'auto',
        lang: 'sql'
      }
    ])
  })

  it('are plain where the library says nothing, and blank for plain text', () => {
    const [row] = snippetRows(
      [{ id: 'p', name: 'notes', createdAt: 1, language: 'plaintext' }],
      languageOf
    )
    expect(row).toEqual({
      kind: 'snippet',
      id: 'p',
      name: 'notes',
      tags: [],
      isSecret: false,
      color: null,
      isFavorite: false,
      language: 'plaintext',
      lang: ''
    })
  })
})

const tool = (id: string): Row => ({ kind: 'command', id, name: id })
const snippet = (id: string, isFavorite = false): Row => ({
  kind: 'snippet',
  id,
  name: id,
  isFavorite
})
const FIVE_TOOLS = ['base64', 'json', 'uuid', 'hash', 'jwt'].map((id) => tool(id))
const shelf = (over: Partial<Listing> = {}): Row[] =>
  listedRows({
    query: '',
    matchedTools: FIVE_TOOLS,
    snippets: [snippet('new'), snippet('pinned', true), snippet('old')],
    isToolsOpen: false,
    recentTools: [],
    ...over
  })

describe('the list with nothing typed', () => {
  it('is the pinned snippets, then the rest, each under its label, then the tools shut', () => {
    expect(shelf()).toEqual([
      { kind: 'label', id: 'pinned', nameKey: 'quickLook.pinned' },
      snippet('pinned', true),
      { kind: 'label', id: 'recent', nameKey: 'quickLook.recent' },
      snippet('new'),
      snippet('old'),
      { kind: 'tools', id: '__tools__', nameKey: 'quickLook.toolsHeader', count: 5 }
    ])
  })

  it('has no label for a group that is empty, and is the same for a query of spaces', () => {
    expect(shape(shelf({ snippets: [snippet('new'), snippet('old')] })).slice(0, 3)).toEqual([
      '[recent]',
      'new',
      'old'
    ])
    expect(shape(shelf({ snippets: [snippet('pinned', true)] })).slice(0, 3)).toEqual([
      '[pinned]',
      'pinned',
      '__tools__'
    ])
    expect(shelf({ query: '   ' })).toEqual(shelf())
    expect(shelf({ query: null })).toEqual(shelf())
  })

  it('puts the three tools last used above the rest, each once, where they still exist', () => {
    const listed = shelf({ recentTools: ['jwt', 'gone', 'json', 'jwt', 'uuid', 'hash'] })
    expect(shape(listed).slice(5)).toEqual(['[tools]', 'jwt', 'json', 'uuid', '__tools__'])
    expect(listed.at(-1)).toEqual({
      kind: 'tools',
      id: '__tools__',
      nameKey: 'quickLook.allTools',
      count: 5
    })
    expect(listed.filter((row) => row['isRecent'] === true).map((row) => row['id'])).toEqual([
      'jwt',
      'json',
      'uuid'
    ])
    expect(listed[5]).toEqual({ kind: 'label', id: 'tools', nameKey: 'quickLook.toolsHeader' })
  })

  it('opens every tool under the header, those last used among them', () => {
    const listed = shelf({ recentTools: ['jwt'], isToolsOpen: true })
    const header = listed.findIndex((row) => row['kind'] === 'tools')
    expect(listed.slice(header + 1)).toEqual(FIVE_TOOLS)
    expect(shelf({ recentTools: null, isToolsOpen: true }).slice(-5)).toEqual(FIVE_TOOLS)
  })

  it('has no tools at all where none is on offer', () => {
    expect(shape(shelf({ matchedTools: [], recentTools: ['jwt'] }))).toEqual([
      '[pinned]',
      'pinned',
      '[recent]',
      'new',
      'old'
    ])
  })
})

const typing = (over: Partial<Listing> = {}): Row[] =>
  listedRows({
    query: 'json',
    matchedTools: [tool('json')],
    snippets: [
      { kind: 'snippet', id: 'a', name: 'json notes', isFavorite: false },
      { kind: 'snippet', id: 'b', name: 'pinned json', isFavorite: true },
      { kind: 'snippet', id: 'c', name: 'unrelated', isFavorite: true }
    ],
    isToolsOpen: true,
    recentTools: ['json'],
    ...over
  })

describe('the list while typing', () => {
  it('is the tools, then what matches by match alone, then the row that creates', () => {
    expect(shape(typing())).toEqual(['__tools__', 'json', 'a', 'b', '__create__'])
    expect(typing().some((row) => row['kind'] === 'label' || row['isRecent'] === true)).toBe(false)
    expect(typing()[0]).toEqual({
      kind: 'tools',
      id: '__tools__',
      nameKey: 'quickLook.toolsHeader',
      count: 1
    })
  })

  it('keeps the tools shut until they are opened, and drops the header where none matches', () => {
    expect(shape(typing({ isToolsOpen: false }))).toEqual(['__tools__', 'a', 'b', '__create__'])
    expect(shape(typing({ matchedTools: [] }))).toEqual(['a', 'b', '__create__'])
  })

  it('names the row that creates by what was typed, and it is the only row where nothing matches', () => {
    expect(typing({ query: '  stuck orders  ', matchedTools: [] })).toEqual([
      { kind: 'create', id: '__create__', name: 'stuck orders' }
    ])
  })
})

describe('where the selection may land', () => {
  const label = { kind: 'label' }
  const row = { kind: 'snippet' }

  it('is any row but a label', () => {
    expect([isSelectableRow(row), isSelectableRow(label), isSelectableRow(undefined)]).toEqual([
      true,
      false,
      false
    ])
  })

  it('is the row asked for or the next that can hold it', () => {
    expect([
      selectableIndex([label, row, row], 0),
      selectableIndex([label, row, label, row], 2),
      selectableIndex([row, row], 1),
      selectableIndex([row, label, row], 0)
    ]).toEqual([1, 3, 1, 0])
  })

  it('is the last before it where none follows, and the top where there is none', () => {
    expect([
      selectableIndex([label, row, label], 2),
      selectableIndex([row, row], 9),
      selectableIndex([label], 0),
      selectableIndex([], 0)
    ]).toEqual([1, 1, 0, 0])
  })
})

const savedRow = (over: Row = {}): Row => ({
  kind: 'snippet',
  id: 's',
  name: 'S',
  lang: 'json',
  ...over
})

describe('what a row leads with', () => {
  it('is the icon of its kind in the snippet hue, for a snippet', () => {
    expect(rowMark(savedRow())).toEqual({ icon: 'braces', hue: 'snippet', isBare: false })
    expect(rowMark(savedRow({ lang: '' })).icon).toBe('file-text')
  })

  it('is its own icon on a plain well for a tool, and a plus for the row that creates', () => {
    expect(rowMark({ kind: 'command', icon: 'hash' })).toEqual({
      icon: 'hash',
      hue: null,
      isBare: false
    })
    expect(rowMark({ kind: 'create' }, true)).toEqual({ icon: 'plus', hue: null, isBare: false })
  })

  it('is a bare chevron for the tools, turned as they open', () => {
    expect(rowMark({ kind: 'tools' })).toEqual({ icon: 'chevron-right', hue: null, isBare: true })
    expect(rowMark({ kind: 'tools' }, false).icon).toBe('chevron-right')
    expect(rowMark({ kind: 'tools' }, true)).toEqual({
      icon: 'chevron-down',
      hue: null,
      isBare: true
    })
  })
})

describe('the tags a row shows as dots', () => {
  it('are its own, without the one its icon says already, three at most', () => {
    expect(dotTags(savedRow({ tags: ['json', 'config', 'frontend'] }))).toEqual([
      'config',
      'frontend'
    ])
    expect(dotTags(savedRow({ tags: ['a', 'b', 'c', 'd'] }))).toEqual(['a', 'b', 'c'])
    expect(dotTags({ kind: 'tools' })).toEqual([])
  })
})

describe('whether a row opens in the launcher itself', () => {
  it('does for a snippet the launcher can show', () => {
    expect([isInlineEditable(savedRow()), isInlineEditable(savedRow({ lang: '' }))]).toEqual([
      true,
      true
    ])
  })

  it('does not for a diagram, a prompt, a secret, or what is no snippet', () => {
    expect(
      [
        savedRow({ lang: 'mermaid' }),
        savedRow({ lang: 'claude' }),
        savedRow({ isSecret: true }),
        { kind: 'command' },
        null,
        undefined
      ].map((row) => isInlineEditable(row))
    ).toEqual([false, false, false, false, false, false])
  })
})

describe('what Enter does on a row, in the words of the catalogue', () => {
  it('edits a snippet the launcher can show, and opens one it cannot, or a tool', () => {
    expect([
      enterHintKey(savedRow()),
      enterHintKey(savedRow({ lang: 'mermaid' })),
      enterHintKey(savedRow({ isSecret: true })),
      enterHintKey({ kind: 'command' }),
      enterHintKey({ kind: 'create' })
    ]).toEqual([
      'quickLookResults.enter.edit',
      'quickLookResults.enter.open',
      'quickLookResults.enter.open',
      'quickLookResults.enter.open',
      'quickLookResults.enter.create'
    ])
  })

  it('shows the tools or hides them, and says nothing for no row or a label', () => {
    expect([
      enterHintKey({ kind: 'tools' }),
      enterHintKey({ kind: 'tools' }, false),
      enterHintKey({ kind: 'tools' }, true),
      enterHintKey(null),
      enterHintKey(undefined),
      enterHintKey({ kind: 'label' })
    ]).toEqual([
      'quickLookResults.enter.show',
      'quickLookResults.enter.show',
      'quickLookResults.enter.hide',
      null,
      null,
      null
    ])
  })
})

describe('the tools the launcher offers', () => {
  it('are ten, each a row with its panel, under an alias a search can find', () => {
    expect(CONVERT_TOOLS.map((offered) => [offered.id, offered.nameKey, offered.panel])).toEqual(
      ['base64', 'jwt', 'url', 'epoch', 'json', 'xml', 'uuid', 'lines', 'hash', 'regex'].map(
        (id) => [id, `tools.alias.${id}`, id]
      )
    )
    const offered = convertItems()
    expect(offered.map((row) => [row['kind'], row['id'], row['panel']])).toEqual(
      CONVERT_TOOLS.map((listed) => ['command', listed.id, listed.panel])
    )
    expect(ids(rank('base64', offered))).toEqual(['base64'])
    expect(ids(rank('date', offered))).toContain('epoch')
  })

  it('take their icon and the word for what they do from the tools themselves', () => {
    const marks = convertItems().map((row) => [row['id'], row['icon'], row['action']])
    expect(marks.filter(([id]) => ['base64', 'jwt', 'uuid'].includes(String(id)))).toEqual([
      ['base64', 'binary', 'Encode'],
      ['jwt', 'shield-check', 'Decode'],
      ['uuid', 'hash', 'Generate']
    ])
    expect(
      convertItems().every((row) => typeof row['name'] === 'string' && row['name'] !== '')
    ).toBe(true)
  })
})
