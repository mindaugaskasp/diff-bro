import { describe, expect, it } from 'vitest'
import { cappedDays } from '../../../../src/App/RendererProcess/Home/cappedDays'
import type { RecentDay } from '../../../../src/App/RendererProcess/Home/homeRecent'

const day = (key: string, size: number): RecentDay => ({
  key,
  labelKey: `homePanel.day.${key}`,
  tiles: Array.from({ length: size }, (_tile, place) => ({
    kind: 'snippet',
    id: `${key}-${String(place)}`,
    name: key,
    hue: 'snippet',
    icon: 'file',
    tags: [],
    kindKey: 'homePanel.kind.snippet',
    formatKey: '',
    at: 0
  }))
})

const sizes = (days: readonly RecentDay[]): [string, number][] =>
  days.map(({ key, tiles }) => [key, tiles.length])

describe('the days Home draws, capped', () => {
  it('are all of them, with nothing left out, under the cap', () => {
    const capped = cappedDays([day('today', 2), day('earlier', 3)], 5)
    expect([sizes(capped.days), capped.more]).toEqual([
      [
        ['today', 2],
        ['earlier', 3]
      ],
      0
    ])
  })

  it('are the newest rows up to the cap, a day cut short and the days after it gone', () => {
    const capped = cappedDays([day('today', 2), day('yesterday', 4), day('earlier', 9)], 5)
    expect([sizes(capped.days), capped.more]).toEqual([
      [
        ['today', 2],
        ['yesterday', 3]
      ],
      10
    ])
    expect(capped.days[1]?.tiles.at(-1)?.id).toBe('yesterday-2')
  })
})
