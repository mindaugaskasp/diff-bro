import { describe, expect, it } from 'vitest'
import { homePins } from '../../../../src/App/RendererProcess/Home/homePins'

type Sources = Parameters<typeof homePins>[0]

const diff = (id: string, from: string | null, isStarred = true): Sources['diffs'][number] => ({
  id,
  name: `diff ${id}`,
  format: null,
  from,
  favorite: isStarred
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

const pinsOf = (sources: Partial<Sources>): string[] =>
  homePins({ diffs: [], snippets: [], tools: [], query: '', ...sources }).map(
    (tile) => `${tile.kind}:${tile.id}`
  )

describe("Home's pins", () => {
  it('are starred diffs, then starred snippets, then pinned tools', () => {
    expect(
      pinsOf({
        diffs: [diff('d1', null), diff('d2', 'Ana'), diff('d3', null, false)],
        snippets: [snippet('s1', false), snippet('s2'), { name: 'unstarred' }],
        tools: [tool('t1', false), tool('t2')]
      })
    ).toEqual(['diff:d1', 'received:d2', 'snippet:s2', 'tool:t2'])
  })

  it('stop at six', () => {
    const diffs = ['1', '2', '3', '4', '5', '6', '7'].map((id) => diff(id, null))
    expect(pinsOf({ diffs })).toHaveLength(6)
  })

  it("keep only what matches Home's search", () => {
    expect(
      pinsOf({ diffs: [diff('d1', null)], snippets: [snippet('s1')], query: 'snippet' })
    ).toEqual(['snippet:s1'])
  })
})
