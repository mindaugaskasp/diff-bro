import { describe, expect, it } from 'vitest'
import {
  rank,
  resultRows,
  selectableIndex,
  scoreItem,
  snippetRows,
  NO_MATCH
} from '../../../src/renderer/src/utils/quickLook'

const item = (over) => ({ kind: 'snippet', id: '1', name: '', tags: [], lang: '', ...over })

describe('scoreItem', () => {
  it('scores every item 0 for an empty query (order is preserved untouched)', () => {
    expect(scoreItem('', item({ name: 'anything' }))).toBe(0)
    expect(scoreItem('   ', item({ name: 'anything' }))).toBe(0)
  })

  it('ranks a name prefix above a name substring above a tag above a format', () => {
    expect(scoreItem('con', item({ name: 'config.json' }))).toBe(0)
    expect(scoreItem('fig', item({ name: 'config.json' }))).toBe(1)
    expect(scoreItem('prod', item({ name: 'nginx', tags: ['prod'] }))).toBe(2)
    expect(scoreItem('sql', item({ name: 'nginx', tags: ['prod'], lang: 'sql' }))).toBe(3)
  })

  it('is case-insensitive and trims the query', () => {
    expect(scoreItem('  CONFIG ', item({ name: 'config.json' }))).toBe(0)
  })

  it('returns NO_MATCH when nothing matches', () => {
    expect(scoreItem('zzz', item({ name: 'config', tags: ['prod'], lang: 'json' }))).toBe(NO_MATCH)
  })
})

describe('rank', () => {
  const items = [
    item({ id: 'a', name: 'app.config.json', tags: ['config'], lang: 'json' }),
    item({ id: 'b', kind: 'diff', name: 'config-v1 vs v2', tags: ['config'], lang: 'json' }),
    item({ id: 'c', name: 'nginx.conf', tags: ['config', 'prod'], lang: 'nginx' }),
    item({ id: 'd', name: 'cohort query', tags: ['sql'], lang: 'sql' })
  ]

  it('returns the full list in input order for an empty query', () => {
    expect(rank('', items).map((i) => i.id)).toEqual(['a', 'b', 'c', 'd'])
  })

  it('drops non-matches and orders by score, keeping input order within a band', () => {
    // 'config' → b is a name PREFIX (band 0), a is a name substring (band 1),
    // c is a tag hit (band 2). d does not match at all.
    expect(rank('config', items).map((i) => i.id)).toEqual(['b', 'a', 'c'])
  })

  it('merges snippets and diffs into one ranked list', () => {
    const ids = rank('json', items).map((i) => i.id)
    expect(ids).toContain('a')
    expect(ids).toContain('b')
    expect(ids).not.toContain('d')
  })

  it('tolerates a null list', () => {
    expect(rank('x', null)).toEqual([])
  })
})

describe('snippetRows', () => {
  const languageOf = (e) => e.language ?? 'plaintext'
  const entries = [
    { id: 'a', name: 'older', createdAt: 1, language: 'sql' },
    { id: 'b', name: 'newer', createdAt: 2, tags: ['work'] }
  ]

  it('lists newest first without mutating the store array', () => {
    const before = entries.map((e) => e.id)
    expect(snippetRows(entries, languageOf).map((r) => r.id)).toEqual(['b', 'a'])
    expect(entries.map((e) => e.id)).toEqual(before)
  })

  it('blanks a plaintext language so a search cannot match on it', () => {
    const rows = snippetRows(entries, languageOf)
    expect(rows.find((r) => r.id === 'b').lang).toBe('')
    expect(rows.find((r) => r.id === 'a').lang).toBe('sql')
  })

  it('defaults tags to an array so a row never reads undefined', () => {
    expect(snippetRows(entries, languageOf).find((r) => r.id === 'a').tags).toEqual([])
  })

  // `lang` is for DISPLAY and flattens plaintext to ''. Saving that back as the
  // snippet's language rewrites it: an explicit 'plaintext' became 'auto' (so a
  // SQL-looking body silently re-detected as sql), and an 'auto' snippet froze
  // to whatever it had resolved to. The stored value has to travel separately.
  it('carries the STORED language beside the displayed one', () => {
    const stored = [
      { id: 'p', name: 'pinned plain', createdAt: 3, language: 'plaintext' },
      { id: 'a', name: 'auto sql', createdAt: 2, language: 'auto' }
    ]
    const resolve = (e) => (e.language === 'auto' ? 'sql' : e.language)
    const rows = snippetRows(stored, resolve)
    const plain = rows.find((r) => r.id === 'p')
    const auto = rows.find((r) => r.id === 'a')
    expect(plain.language).toBe('plaintext')
    expect(plain.lang).toBe('')
    expect(auto.language).toBe('auto')
    expect(auto.lang).toBe('sql')
  })
})

describe('resultRows', () => {
  const tools = [{ kind: 'command', id: 'base64', name: 'Base64' }]
  const snippets = [{ kind: 'snippet', id: 's1', name: 'deploy notes' }]
  const rows = (o) =>
    resultRows({ query: '', matchedTools: tools, snippets, toolsOpen: false, ...o })

  it('offers no create row until something is typed', () => {
    expect(rows().some((r) => r.kind === 'create')).toBe(false)
  })

  it('ignores a query that is only whitespace', () => {
    expect(rows({ query: '   ' }).some((r) => r.kind === 'create')).toBe(false)
  })

  // Last, not first: the selection must stay on the best match, and Cmd+N is
  // the fast path from anywhere.
  it('puts the create row last, behind every match', () => {
    const out = rows({ query: 'deploy' })
    expect(out.at(-1)).toMatchObject({ kind: 'create', name: 'deploy' })
    expect(out.some((r) => r.kind === 'snippet')).toBe(true)
  })

  it('names the create row with the trimmed query', () => {
    expect(rows({ query: '  stuck orders  ' }).at(-1).name).toBe('stuck orders')
  })

  // Tools arrive pre-ranked from the caller, so "nothing matches" is an empty
  // matchedTools plus a query no snippet answers.
  it('is the only row when nothing matches, so Enter creates', () => {
    const out = rows({ query: 'zzzz', matchedTools: [] })
    expect(out).toHaveLength(1)
    expect(out[0].kind).toBe('create')
  })

  it('keeps the tools header collapsed until asked, then expands in place', () => {
    expect(rows().filter((r) => r.kind === 'command')).toHaveLength(0)
    const open = rows({ toolsOpen: true })
    const header = open.findIndex((r) => r.kind === 'tools')
    expect(open[header]).toMatchObject({ kind: 'tools', count: 1 })
    expect(open[header + 1].kind).toBe('command')
  })

  it('drops the tools header entirely when no tool matches', () => {
    expect(rows({ matchedTools: [] }).some((r) => r.kind === 'tools')).toBe(false)
  })

  // The header is built in utils/, which cannot translate — it carries a key.
  it('gives the tools header a message id rather than raw English', () => {
    const header = rows({ toolsOpen: true }).find((r) => r.kind === 'tools')
    expect(header).toMatchObject({ nameKey: 'quickLook.toolsHeader' })
  })
})

// #276: with nothing typed the launcher is a shelf — what is pinned, what is
// recent, then the tools reached for last. Typing turns it back into a ranking.
describe('resultRows, with nothing typed', () => {
  const tool = (id) => ({ kind: 'command', id, name: id })
  const tools = ['base64', 'json', 'uuid', 'hash', 'jwt'].map(tool)
  const snip = (id, favorite = false) => ({ kind: 'snippet', id, name: id, favorite })
  const snippets = [snip('new'), snip('pinned', true), snip('old')]
  const shelf = (o) =>
    resultRows({
      query: '',
      matchedTools: tools,
      snippets,
      toolsOpen: false,
      recentTools: [],
      ...o
    })
  const shape = (out) => out.map((r) => (r.kind === 'label' ? `[${r.id}]` : r.id))

  it('lists pinned snippets, then the rest, each under its label', () => {
    expect(shape(shelf()).slice(0, 5)).toEqual(['[pinned]', 'pinned', '[recent]', 'new', 'old'])
  })

  it('has no Pinned label with nothing pinned', () => {
    const out = shelf({ snippets: [snip('new'), snip('old')] })
    expect(shape(out).slice(0, 3)).toEqual(['[recent]', 'new', 'old'])
  })

  it('puts the three most recent tools after the snippets, above All tools', () => {
    const out = shelf({ recentTools: ['jwt', 'gone', 'json', 'uuid', 'hash'] })
    expect(shape(out).slice(5)).toEqual(['[tools]', 'jwt', 'json', 'uuid', '__tools__'])
    expect(out.at(-1)).toMatchObject({ kind: 'tools', nameKey: 'quickLook.allTools', count: 5 })
    expect(out.filter((r) => r.recent).map((r) => r.id)).toEqual(['jwt', 'json', 'uuid'])
  })

  it('keeps a plain Tools header, and no label, when no tool was used yet', () => {
    const out = shelf()
    expect(out.some((r) => r.kind === 'label' && r.id === 'tools')).toBe(false)
    expect(out.at(-1)).toMatchObject({ kind: 'tools', nameKey: 'quickLook.toolsHeader' })
  })

  it('opens every tool under the header, the recent ones included', () => {
    const out = shelf({ recentTools: ['jwt'], toolsOpen: true })
    const header = out.findIndex((r) => r.kind === 'tools')
    expect(out.slice(header + 1).map((r) => r.id)).toEqual(tools.map((t) => t.id))
  })

  it('gives every label a message id', () => {
    for (const row of shelf({ recentTools: ['jwt'] }).filter((r) => r.kind === 'label')) {
      expect(row.nameKey).toMatch(/^quickLook\./)
    }
  })
})

describe('resultRows, while typing', () => {
  const tools = [{ kind: 'command', id: 'json', name: 'JSON' }]
  const snippets = [
    { kind: 'snippet', id: 'a', name: 'json notes', favorite: false },
    { kind: 'snippet', id: 'b', name: 'pinned json', favorite: true }
  ]

  it('drops every label and ranks by match alone, so a pin earns no boost', () => {
    const out = resultRows({
      query: 'json',
      matchedTools: tools,
      snippets,
      toolsOpen: true,
      recentTools: ['json']
    })
    expect(out.some((r) => r.kind === 'label')).toBe(false)
    expect(out.map((r) => r.id)).toEqual(['__tools__', 'json', 'a', 'b', '__create__'])
    expect(out.some((r) => r.recent)).toBe(false)
  })
})

describe('snippetRows, for the shelf', () => {
  it('carries whether a snippet is pinned', () => {
    const rows = snippetRows(
      [
        { id: '1', name: 'a', createdAt: 2, favorite: true },
        { id: '2', name: 'b', createdAt: 1 }
      ],
      () => 'json'
    )
    expect(rows.map((r) => r.favorite)).toEqual([true, false])
  })
})

describe('selectableIndex', () => {
  const label = { kind: 'label' }
  const row = { kind: 'snippet' }

  it('lands on the first row at or after the one asked for', () => {
    expect(selectableIndex([label, row, row], 0)).toBe(1)
    expect(selectableIndex([label, row, label, row], 2)).toBe(3)
    expect(selectableIndex([row, row], 1)).toBe(1)
  })

  it('falls back to the last row before it, then to 0', () => {
    expect(selectableIndex([label, row, label], 2)).toBe(1)
    expect(selectableIndex([row, row], 9)).toBe(1)
    expect(selectableIndex([label], 0)).toBe(0)
    expect(selectableIndex([], 0)).toBe(0)
  })
})
