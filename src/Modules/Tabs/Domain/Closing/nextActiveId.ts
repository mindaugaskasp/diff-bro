interface Identified {
  readonly id: string
}

// The tab beside one, right first and then left.
function neighbourOf(strip: readonly Identified[], place: number): string | null {
  return strip[place + 1]?.id ?? strip[place - 1]?.id ?? null
}

// Which tab is shown once one closes. Closing the one shown moves right,
// then left; null where nothing is left.
export function nextActiveId(
  ...[tabs, closingId, activeId]: [readonly Identified[] | null | undefined, string, string | null]
): string | null {
  const strip = tabs ?? []
  if (closingId !== activeId) return strip.some((tab) => tab.id === activeId) ? activeId : null
  const place = strip.findIndex((tab) => tab.id === closingId)
  return place === -1 ? activeId : neighbourOf(strip, place)
}
