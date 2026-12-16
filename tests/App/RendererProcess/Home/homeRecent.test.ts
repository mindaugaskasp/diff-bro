import { describe, expect, it } from 'vitest'
import { homeRecent } from '../../../../src/App/RendererProcess/Home/homeRecent'

const NOW = new Date(2026, 11, 13, 12).getTime()
const HOUR = 3_600_000

type Diff = Parameters<typeof homeRecent>[0]['diffs'][number]

const diff = (id: string, createdAt: number): Diff => ({
  id,
  name: `diff ${id}`,
  format: 'json',
  from: null,
  createdAt,
  tags: ['work']
})

describe("Home's recent rows", () => {
  it('group by day, newest first, each as a tile with its time', () => {
    const days = homeRecent({
      diffs: [diff('d1', NOW - HOUR), diff('d2', NOW - 30 * HOUR)],
      snippets: [{ id: 's1', name: 'snippet s1', language: 'sql', createdAt: NOW - 2 * HOUR }],
      now: NOW,
      query: ''
    })
    expect(
      days.map((day) => [day.key, day.tiles.map((tile) => `${tile.kind}:${tile.id}`)])
    ).toEqual([
      ['today', ['diff:d1', 'snippet:s1']],
      ['yesterday', ['diff:d2']]
    ])
    expect(days[0]?.tiles[0]).toEqual({
      kind: 'diff',
      id: 'd1',
      name: 'diff d1',
      hue: 'diff',
      icon: 'braces',
      formatKey: 'language.json',
      tags: ['work'],
      at: NOW - HOUR
    })
  })

  it("drop a day whose rows all miss Home's search", () => {
    const days = homeRecent({
      diffs: [diff('d1', NOW - HOUR), diff('d2', NOW - 30 * HOUR)],
      snippets: [],
      now: NOW,
      query: 'd2'
    })
    expect(days.map((day) => day.key)).toEqual(['yesterday'])
  })

  it('date a snippet with no creation time by its last edit, and give it an empty id', () => {
    const days = homeRecent({
      diffs: [],
      snippets: [{ name: 'loose', updatedAt: NOW - HOUR }],
      now: NOW,
      query: ''
    })
    expect(days[0]?.tiles[0]).toMatchObject({ kind: 'snippet', id: '', at: NOW - HOUR })
  })
})
