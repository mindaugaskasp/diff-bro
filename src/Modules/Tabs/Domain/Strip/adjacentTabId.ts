interface Identified {
  readonly id: string
}

// The tab one step along the strip, or null at either end: for a control
// that turns itself off where there is nowhere to go.
export function adjacentTabId(
  ...[tabs, activeId, delta]: [readonly Identified[] | null | undefined, string | null, number]
): string | null {
  const strip = tabs ?? []
  const place = strip.findIndex((tab) => tab.id === activeId)
  return place === -1 ? null : (strip[place + delta]?.id ?? null)
}
