import { describe, expect, it } from 'vitest'
import { homeRecent } from '../../../../src/App/RendererProcess/Home/homeRecent'

const NOW = new Date(2026, 11, 13, 12).getTime()
const HOUR = 3_600_000

type Sources = Parameters<typeof homeRecent>[0]
type Diff = Sources['diffs'][number]
type Days = ReturnType<typeof homeRecent>

const WORDS: ReadonlyMap<string, string> = new Map([
  ['homePanel.kind.diff', 'Diff'],
  ['homePanel.kind.received', 'Received'],
  ['homePanel.kind.snippet', 'Snippet'],
  ['language.json', 'JSON'],
  ['language.sql', 'SQL']
])
const translate = (key: string): string => WORDS.get(key) ?? key

const diff = (id: string, createdAt: number): Diff => ({
  id,
  name: `diff ${id}`,
  format: 'json',
  from: null,
  createdAt,
  tags: ['work']
})

const recentOf = (sources: Partial<Sources>): Days =>
  homeRecent({
    diffs: [],
    snippets: [],
    now: NOW,
    query: '',
    tags: [],
    pinned: new Set(),
    translate,
    ...sources
  })

const keysOf = (days: Days): [string, string[]][] =>
  days.map((day) => [day.key, day.tiles.map((tile) => `${tile.kind}:${tile.id}`)])

describe("Home's recent rows", () => {
  it('group by day, newest first, each as a tile with its time', () => {
    const days = recentOf({
      diffs: [diff('d1', NOW - HOUR), diff('d2', NOW - 30 * HOUR)],
      snippets: [{ id: 's1', name: 'snippet s1', language: 'sql', createdAt: NOW - 2 * HOUR }]
    })
    expect(keysOf(days)).toEqual([
      ['today', ['diff:d1', 'snippet:s1']],
      ['yesterday', ['diff:d2']]
    ])
    expect(days[0]?.tiles[0]).toEqual({
      kind: 'diff',
      id: 'd1',
      name: 'diff d1',
      hue: 'diff',
      icon: 'braces',
      kindKey: 'homePanel.kind.diff',
      formatKey: 'language.json',
      tags: ['work'],
      at: NOW - HOUR
    })
  })

  it('list every row under a tag scope, however old, and only those', () => {
    const many = Array.from({ length: 10 }, (_slot, place) =>
      diff(`d${String(place)}`, NOW - place * HOUR)
    )
    const old = { ...diff('old', NOW - 400 * HOUR), tags: ['infra/prod'] }
    const days = recentOf({ diffs: [...many, old], tags: ['infra'] })
    expect(keysOf(days)).toEqual([['earlier', ['diff:old']]])
    expect(keysOf(recentOf({ diffs: [...many, old] })).flatMap(([, rows]) => rows)).toHaveLength(8)
  })

  it('search the whole library, not only the latest eight', () => {
    const many = Array.from({ length: 10 }, (_slot, place) =>
      diff(`d${String(place)}`, NOW - place * HOUR)
    )
    const old = { ...diff('old', NOW - 400 * HOUR), name: 'needle in the stack' }
    expect(keysOf(recentOf({ diffs: [...many, old], query: 'needle' }))).toEqual([
      ['earlier', ['diff:old']]
    ])
  })

  it("drop a day whose rows all miss Home's search", () => {
    const days = recentOf({
      diffs: [diff('d1', NOW - HOUR), diff('d2', NOW - 30 * HOUR)],
      query: 'd2'
    })
    expect(days.map((day) => day.key)).toEqual(['yesterday'])
  })

  it('find a row by its kind, its format or a tag, as well as its name', () => {
    const sources = {
      diffs: [
        diff('d1', NOW - HOUR),
        { ...diff('d2', NOW - 2 * HOUR), format: null, from: 'Ana', tags: ['infra'] }
      ],
      snippets: [{ id: 's1', name: 'query', language: 'sql', createdAt: NOW - 3 * HOUR }]
    }
    const found = (query: string): string[] =>
      keysOf(recentOf({ ...sources, query })).flatMap(([, keys]) => keys)
    expect(found('json')).toEqual(['diff:d1'])
    expect(found('received')).toEqual(['received:d2'])
    expect(found('infra')).toEqual(['received:d2'])
    expect(found('snippet')).toEqual(['snippet:s1'])
    expect(found('sql')).toEqual(['snippet:s1'])
  })

  it('leave out what is pinned, and the day that empties', () => {
    const days = recentOf({
      diffs: [
        diff('d1', NOW - HOUR),
        { ...diff('d2', NOW - 2 * HOUR), from: 'Ana' },
        diff('d3', NOW - 30 * HOUR)
      ],
      snippets: [
        { id: 's1', name: 'kept', createdAt: NOW - 3 * HOUR },
        { id: 's2', name: 'pinned', createdAt: NOW - 3 * HOUR },
        { name: 'loose', createdAt: NOW - 4 * HOUR }
      ],
      pinned: new Set(['received-d2', 'diff-d3', 'snippet-s2'])
    })
    expect(keysOf(days)).toEqual([['today', ['diff:d1', 'snippet:s1', 'snippet:']]])
  })

  it('still fill the list when the newest items are pinned', () => {
    const diffs = Array.from({ length: 10 }, (_unused, i) => diff(`d${String(i)}`, NOW - i * 1000))
    const days = recentOf({ diffs, pinned: new Set(['diff-d0', 'diff-d1']) })
    expect(days[0]?.tiles.map((tile) => tile.id)).toEqual([
      'd2',
      'd3',
      'd4',
      'd5',
      'd6',
      'd7',
      'd8',
      'd9'
    ])
  })

  it('date a snippet with no creation time by its last edit, and give it an empty id', () => {
    const days = recentOf({ snippets: [{ name: 'loose', updatedAt: NOW - HOUR }] })
    expect(days[0]?.tiles[0]).toMatchObject({ kind: 'snippet', id: '', at: NOW - HOUR })
  })
})
