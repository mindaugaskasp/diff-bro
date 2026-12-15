import { describe, expect, it } from 'vitest'
import { type SavedRow, sidebarRecent } from './subject'

const NOW = new Date(2026, 9, 23, 15, 0).getTime()
const daysAgo = (days: number, hour = 10): number => {
  const day = new Date(NOW)
  day.setDate(day.getDate() - days)
  day.setHours(hour, 0, 0, 0)
  return day.getTime()
}

const idsOf = (rows: readonly { id: string }[]): string[] => rows.map((row) => row.id)

describe('sidebarRecent', () => {
  it('merges diffs and snippets newest first, by their last change', () => {
    const groups = sidebarRecent({
      diffs: [{ id: 'd1', name: 'api.yaml', createdAt: daysAgo(0, 9) }],
      snippets: [
        { id: 's1', name: 'old', createdAt: daysAgo(5) },
        { id: 's2', name: 'edited', createdAt: daysAgo(9), updatedAt: daysAgo(0, 11) }
      ],
      now: NOW
    })
    expect(groups[0]?.key).toBe('today')
    expect(idsOf(groups[0]?.items ?? [])).toEqual(['s2', 'd1'])
  })

  it('buckets by local day: today, yesterday, this week, earlier', () => {
    const groups = sidebarRecent({
      diffs: [0, 1, 4, 20].map((days) => ({
        id: `d${String(days)}`,
        name: 'x',
        createdAt: daysAgo(days)
      })),
      snippets: [],
      now: NOW
    })
    expect(groups.map((group) => group.key)).toEqual(['today', 'yesterday', 'thisWeek', 'earlier'])
  })

  it('marks a diff someone sealed for the user as received', () => {
    const [group] = sidebarRecent({
      diffs: [{ id: 'r', name: 'notes.md', createdAt: daysAgo(0), from: 'abc' }],
      snippets: [],
      now: NOW
    })
    expect(group?.items[0]?.kind).toBe('received')
  })

  it('stops at the limit and drops empty groups', () => {
    const snippets: SavedRow[] = [...Array(12).keys()].map((hour) => ({
      id: `s${String(hour)}`,
      name: 'x',
      createdAt: daysAgo(0, hour)
    }))
    const groups = sidebarRecent({ diffs: [], snippets, now: NOW, limit: 5 })
    expect(groups).toHaveLength(1)
    expect(groups[0]?.items).toHaveLength(5)
  })

  it('shows eight by default', () => {
    const snippets: SavedRow[] = [...Array(12).keys()].map((hour) => ({
      id: `s${String(hour)}`,
      name: 'x',
      createdAt: daysAgo(0, hour)
    }))
    const [group] = sidebarRecent({ diffs: [], snippets, now: NOW })
    expect(group?.items).toHaveLength(8)
  })

  it('labels each day from the catalogue', () => {
    const groups = sidebarRecent({
      diffs: [0, 1, 4, 20].map((days) => ({
        id: `d${String(days)}`,
        name: 'x',
        createdAt: daysAgo(days)
      })),
      snippets: [],
      now: NOW
    })
    expect(groups.map((group) => group.labelKey)).toEqual([
      'homePanel.day.today',
      'homePanel.day.yesterday',
      'homePanel.day.thisWeek',
      'homePanel.day.earlier'
    ])
  })

  it('carries each row’s kind, name, time and the entry itself', () => {
    const diff = { id: 'd', name: 'api.yaml', createdAt: daysAgo(0, 9) }
    const snippet = { id: 's', name: 'query', createdAt: daysAgo(0, 8) }
    const [group] = sidebarRecent({ diffs: [diff], snippets: [snippet], now: NOW })
    expect(group?.items).toEqual([
      { kind: 'diff', id: 'd', name: 'api.yaml', at: daysAgo(0, 9), entry: diff },
      { kind: 'snippet', id: 's', name: 'query', at: daysAgo(0, 8), entry: snippet }
    ])
  })

  it('puts six days back in this week, and seven in earlier', () => {
    const groups = sidebarRecent({
      diffs: [6, 7].map((days) => ({
        id: `d${String(days)}`,
        name: 'x',
        createdAt: daysAgo(days)
      })),
      snippets: [],
      now: NOW
    })
    expect(groups.map((group) => [group.key, idsOf(group.items)])).toEqual([
      ['thisWeek', ['d6']],
      ['earlier', ['d7']]
    ])
  })

  it('answers nothing for an empty library', () => {
    expect(sidebarRecent({ diffs: [], snippets: [], now: NOW })).toEqual([])
  })
})
