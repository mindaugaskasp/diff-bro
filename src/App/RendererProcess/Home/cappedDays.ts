import type { RecentDay } from './homeRecent'

// The first rows of the days up to a cap, and how many are left out.
export function cappedDays(
  days: readonly RecentDay[],
  cap: number
): { days: RecentDay[]; more: number } {
  let room = cap
  const kept = days.map((day) => {
    const tiles = day.tiles.slice(0, room)
    room -= tiles.length
    return { ...day, tiles }
  })
  const total = days.reduce((sum, day) => sum + day.tiles.length, 0)
  return { days: kept.filter((day) => day.tiles.length > 0), more: Math.max(0, total - cap) }
}
