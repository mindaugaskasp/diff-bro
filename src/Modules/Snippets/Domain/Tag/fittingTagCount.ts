export interface TagRoom {
  readonly available: number
  readonly start: number
  readonly gap: number
  readonly more: number
  readonly widths: readonly number[]
}

const ROUNDING = 0.5

function widthUsed(room: TagRoom, count: number, uncounted: number): number {
  const tags = room.widths.slice(0, count).reduce((sum, width) => sum + width + room.gap, 0)
  const isCounting = uncounted > 0 || count < room.widths.length
  return room.start + tags + (isCounting ? room.more : -room.gap)
}

export function fittingTagCount(room: TagRoom, uncounted: number): number {
  if (room.available <= 0) return room.widths.length
  const counts = room.widths.map((_width, index) => room.widths.length - index)
  return counts.find((count) => widthUsed(room, count, uncounted) <= room.available + ROUNDING) ?? 0
}
