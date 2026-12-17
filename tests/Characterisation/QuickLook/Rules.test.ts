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
        lang: 'sql',
        updatedAt: 1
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
      lang: '',
      updatedAt: 1
    })
  })

  it('carry when each was last edited, else when it was made, else the oldest of all', () => {
    const rows = snippetRows(
      [
        { id: 'edited', name: 'e', createdAt: 2, updatedAt: 9 },
        { id: 'made', name: 'm', createdAt: 3 },
        { id: 'undated', name: 'u' }
      ],
      languageOf
    )
    expect(rows.map((row) => [row['id'], row['updatedAt']])).toEqual([
      ['made', 3],
      ['edited', 9],
      ['undated', 0]
    ])
  })
})

const tool = (id: string): Row => ({ kind: 'command', id, name: id })
const snippet = (id: string, isFavorite = false, updatedAt = 0): Row => ({
  kind: 'snippet',
  id,
  name: id,
  isFavorite,
  updatedAt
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
  it('is the pinned snippets, then those edited last, each under its label, then the tools shut', () => {
    expect(shelf()).toEqual([
      { kind: 'label', id: 'pinned', nameKey: 'quickLook.pinned' },
      snippet('pinned', true),
      { kind: 'label', id: 'recent', nameKey: 'quickLook.recentlyEdited' },
      snippet('new'),
      snippet('old'),
      { kind: 'tools', id: '__tools__', nameKey: 'quickLook.toolsHeader', count: 5 }
    ])
  })

  it('keeps three edited last, the newest edit first, and folds the rest under the library', () => {
    const snippets = [1, 5, 3, 4, 2].map((edited) => snippet(`s${String(edited)}`, false, edited))
    const listed = shelf({ snippets: [...snippets, snippet('pinned', true, 0)] })
    expect(shape(listed)).toEqual([
      '[pinned]',
      'pinned',
      '[recent]',
      's5',
      's4',
      's3',
      '__library__',
      '__tools__'
    ])
    expect(listed[6]).toEqual({
      kind: 'library',
      id: '__library__',
      nameKey: 'quickLook.library',
      count: 2
    })
  })

  it('opens the library under its header, each row in it marked as folded', () => {
    const snippets = [1, 5, 3, 4, 2].map((edited) => snippet(`s${String(edited)}`, false, edited))
    const listed = shelf({ snippets, isLibraryOpen: true })
    const header = listed.findIndex((row) => row['kind'] === 'library')
    expect(listed.slice(header + 1, header + 3)).toEqual([
      { ...snippet('s1', false, 1), isFolded: true },
      { ...snippet('s2', false, 2), isFolded: true }
    ])
    expect(listed.filter((row) => row['isFolded'] === true)).toHaveLength(2)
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
    expect(listed[5]).toEqual({ kind: 'label', id: 'tools', nameKey: 'quickLook.recentTools' })
  })

  it('opens every tool under the header, those last used among them', () => {
    const listed = shelf({ recentTools: ['jwt'], isToolsOpen: true })
    const header = listed.findIndex((row) => row['kind'] === 'tools')
    expect(listed.slice(header + 1)).toEqual(FIVE_TOOLS)
    expect(shelf({ recentTools: null, isToolsOpen: true }).slice(-5)).toEqual(FIVE_TOOLS)
  })

  it('is a start screen for a library with nothing in it: why, the row that creates, the tools', () => {
    const listed = shelf({ snippets: [], recentTools: ['jwt'] })
    expect(shape(listed)).toEqual([
      'empty',
      '__create__',
      '[tools]',
      'base64',
      'json',
      'uuid',
      'hash',
      'jwt'
    ])
    expect(listed.slice(0, 3)).toEqual([
      { kind: 'notice', id: 'empty', nameKey: 'quickLook.noSnippetsYet' },
      { kind: 'create', id: '__create__', name: '' },
      { kind: 'label', id: 'tools', nameKey: 'quickLook.toolsHeader' }
    ])
  })

  it('says a library it could not read cannot be read, and offers nothing that writes over it', () => {
    const listed = shelf({ isLibraryUnreadable: true, matchedTools: [] })
    expect(listed).toEqual([
      { kind: 'notice', id: 'unreadable', nameKey: 'quickLook.libraryUnreadable' }
    ])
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

  it('is any row but a label or a notice', () => {
    expect(
      [row, label, { kind: 'notice' }, { kind: 'create' }, undefined].map((one) =>
        isSelectableRow(one)
      )
    ).toEqual([true, false, false, true, false])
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
  it('is the icon of its kind in the snippet hue, for a snippet, with no mark after it', () => {
    expect(rowMark(savedRow())).toEqual({
      icon: 'braces',
      hue: 'snippet',
      isBare: false,
      badge: null
    })
    expect(rowMark(savedRow({ lang: '' })).icon).toBe('file-text')
  })

  it('trails a lock on a secret, and the way out on a snippet Enter takes to the main window', () => {
    expect(
      [
        savedRow({ isSecret: true }),
        savedRow({ isSecret: true, lang: 'mermaid' }),
        savedRow({ lang: 'mermaid' }),
        savedRow({ lang: 'claude' })
      ].map((row) => rowMark(row).badge)
    ).toEqual(['lock', 'lock', 'external-link', 'external-link'])
  })

  it('is its own icon on a well of its group for a tool, and a plus for the row that creates', () => {
    expect(rowMark({ kind: 'command', icon: 'hash', hue: 'generate' })).toEqual({
      icon: 'hash',
      hue: 'generate',
      isBare: false,
      badge: null
    })
    expect(rowMark({ kind: 'command', icon: 'hash' }).hue).toBeNull()
    expect(rowMark({ kind: 'create' }, { isToolsOpen: true })).toEqual({
      icon: 'plus',
      hue: null,
      isBare: false,
      badge: null
    })
  })

  it('is a bare chevron for the tools and the library, each turned as it opens', () => {
    const shut = { icon: 'chevron-right', hue: null, isBare: true, badge: null }
    const open = { ...shut, icon: 'chevron-down' }
    expect(rowMark({ kind: 'tools' })).toEqual(shut)
    expect(rowMark({ kind: 'tools' }, { isLibraryOpen: true })).toEqual(shut)
    expect(rowMark({ kind: 'tools' }, { isToolsOpen: true })).toEqual(open)
    expect(rowMark({ kind: 'library' }, { isToolsOpen: true })).toEqual(shut)
    expect(rowMark({ kind: 'library' }, { isLibraryOpen: true })).toEqual(open)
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
      'quickLookFooter.openInApp',
      'quickLookFooter.openInApp',
      'quickLookResults.enter.open',
      'quickLookResults.enter.create'
    ])
  })

  it('shows a fold or hides it, each by its own state, and says nothing for no row, a label or a notice', () => {
    expect([
      enterHintKey({ kind: 'tools' }),
      enterHintKey({ kind: 'tools' }, { isLibraryOpen: true }),
      enterHintKey({ kind: 'tools' }, { isToolsOpen: true }),
      enterHintKey({ kind: 'library' }, { isToolsOpen: true }),
      enterHintKey({ kind: 'library' }, { isLibraryOpen: true }),
      enterHintKey(null),
      enterHintKey(undefined),
      enterHintKey({ kind: 'label' }),
      enterHintKey({ kind: 'notice' })
    ]).toEqual([
      'quickLookResults.enter.show',
      'quickLookResults.enter.show',
      'quickLookResults.enter.hide',
      'quickLookResults.enter.show',
      'quickLookResults.enter.hide',
      null,
      null,
      null,
      null
    ])
  })
})

describe('the tools the launcher offers', () => {
  it('are ten, each a row with its panel, named as its tile and found by its longer name too', () => {
    expect(CONVERT_TOOLS.map((offered) => [offered.id, offered.panel])).toEqual(
      ['base64', 'jwt', 'url', 'epoch', 'json', 'xml', 'uuid', 'lines', 'hash', 'regex'].map(
        (id) => [id, id]
      )
    )
    expect(convertItems().map((row) => row['name'])).toEqual([
      'Base64',
      'JWT',
      'URL',
      'Epoch',
      'JSON',
      'XML',
      'UUID',
      'Lines',
      'Checksum',
      'Regex'
    ])
    const offered = convertItems()
    expect(offered.map((row) => [row['kind'], row['id'], row['panel']])).toEqual(
      CONVERT_TOOLS.map((listed) => ['command', listed.id, listed.panel])
    )
    expect(ids(rank('base64', offered))).toEqual(['base64'])
    expect(ids(rank('date', offered))).toContain('epoch')
    expect(ids(rank('jwt decode', offered))).toEqual(['jwt'])
  })

  it('take their icon, the word for what they do and their group from the tools themselves', () => {
    const marks = convertItems().map((row) => [row['id'], row['icon'], row['action']])
    expect(marks.filter(([id]) => ['base64', 'jwt', 'uuid'].includes(String(id)))).toEqual([
      ['base64', 'binary', 'Encode'],
      ['jwt', 'shield-check', 'Decode'],
      ['uuid', 'hash', 'Generate']
    ])
    expect(
      convertItems().every(
        (row) =>
          typeof row['groupKey'] === 'string' &&
          row['groupKey'].startsWith('toolGroups.') &&
          typeof row['hue'] === 'string'
      )
    ).toBe(true)
    expect(
      convertItems().every((row) => typeof row['name'] === 'string' && row['name'] !== '')
    ).toBe(true)
  })
})
