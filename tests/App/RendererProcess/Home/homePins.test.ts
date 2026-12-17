import { describe, expect, it } from 'vitest'
import { homePins } from '../../../../src/App/RendererProcess/Home/homePins'

type Sources = Parameters<typeof homePins>[0]

const WORDS: ReadonlyMap<string, string> = new Map([
  ['homePanel.kind.diff', 'Diff'],
  ['homePanel.kind.received', 'Received'],
  ['homePanel.kind.snippet', 'Snippet'],
  ['language.json', 'JSON'],
  ['language.plaintext', 'Plain text']
])
const translate = (key: string): string => WORDS.get(key) ?? key

const diff = (id: string, from: string | null, isStarred = true): Sources['diffs'][number] => ({
  id,
  name: `diff ${id}`,
  format: null,
  from,
  favorite: isStarred,
  createdAt: 7
})
const snippet = (id: string, isStarred = true): Sources['snippets'][number] => ({
  id,
  name: `snippet ${id}`,
  favorite: isStarred
})
const tool = (id: string, isPinned = true): Sources['tools'][number] => ({
  id,
  name: `tool ${id}`,
  icon: 'key',
  action: id,
  isPinned
})

const keysOf = (tiles: readonly { kind: string; id: string }[]): string[] =>
  tiles.map((tile) => `${tile.kind}:${tile.id}`)

function pinsOf(sources: Partial<Sources>): { rows: string[]; tools: string[] } {
  const pins = homePins({
    diffs: [],
    snippets: [],
    tools: [],
    query: '',
    tags: [],
    translate,
    ...sources
  })
  return { rows: keysOf(pins.rows), tools: keysOf(pins.tools) }
}

describe("Home's pins", () => {
  it('are starred diffs then starred snippets as rows, and pinned tools as tiles', () => {
    expect(
      pinsOf({
        diffs: [diff('d1', null), diff('d2', 'Ana'), diff('d3', null, false)],
        snippets: [snippet('s1', false), snippet('s2'), { name: 'unstarred' }],
        tools: [tool('t1', false), tool('t2')]
      })
    ).toEqual({ rows: ['diff:d1', 'received:d2', 'snippet:s2'], tools: ['tool:t2'] })
  })

  it('carry the time a row shows as its age', () => {
    const pins = homePins({
      diffs: [diff('d1', null)],
      snippets: [],
      tools: [],
      query: '',
      tags: [],
      translate
    })
    expect(pins.rows[0]?.at).toBe(7)
  })

  it('keep the rows under a tag scope, and no tool, which has no tag', () => {
    expect(
      pinsOf({
        diffs: [{ ...diff('d1', null), tags: ['infra/prod'] }, diff('d2', null)],
        tools: [tool('t1')],
        tags: ['infra']
      })
    ).toEqual({ rows: ['diff:d1'], tools: [] })
  })

  it('stop at six, rows first', () => {
    const diffs = ['1', '2', '3', '4', '5'].map((id) => diff(id, null))
    const pins = pinsOf({ diffs, tools: [tool('t1'), tool('t2')] })
    expect([pins.rows.length, pins.tools]).toEqual([5, ['tool:t1']])
    const many = ['1', '2', '3', '4', '5', '6', '7'].map((id) => diff(id, null))
    expect(pinsOf({ diffs: many, tools: [tool('t1')] }).tools).toEqual([])
    expect(pinsOf({ diffs: many }).rows).toHaveLength(6)
  })

  it("keep a row whose name, kind, format or tag matches Home's search", () => {
    const sources = {
      diffs: [
        diff('d1', null),
        { ...diff('d2', 'Ana'), format: 'json' },
        { ...diff('d3', null), tags: ['infra'] }
      ],
      snippets: [snippet('s1')]
    }
    expect(pinsOf({ ...sources, query: 'snippet' }).rows).toEqual(['snippet:s1'])
    expect(pinsOf({ ...sources, query: 'received' }).rows).toEqual(['received:d2'])
    expect(pinsOf({ ...sources, query: 'json' }).rows).toEqual(['received:d2'])
    expect(pinsOf({ ...sources, query: 'infra' }).rows).toEqual(['diff:d3'])
  })

  it('keep a tool by its name only', () => {
    const tools = [tool('json'), { ...tool('t2'), name: 'Regex' }]
    expect(pinsOf({ tools, query: 'tool' }).tools).toEqual(['tool:json'])
    expect(pinsOf({ tools, query: 'key' }).tools).toEqual([])
  })
})
