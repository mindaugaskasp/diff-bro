interface Identified {
  readonly id: string
}

// The nearest tab that stays, from one that goes: right first, then left.
function nearestStaying(
  ...[strip, closing, activeId]: [readonly Identified[], ReadonlySet<string>, string]
): string | null {
  const place = strip.findIndex((tab) => tab.id === activeId)
  const isStaying = (tab: Identified): boolean => !closing.has(tab.id)
  const after = strip.slice(place + 1).find(isStaying)
  const before = strip.slice(0, Math.max(place, 0)).findLast(isStaying)
  return after?.id ?? before?.id ?? null
}

// Which tab is shown once several close at once: the nearest left
// standing, found among all that stay and not by hopping through those
// that go. Null where none stays.
export function nextActiveIdAfterClosing(
  ...[tabs, closingIds, activeId]: [
    readonly Identified[] | null | undefined,
    readonly string[] | null | undefined,
    string | null
  ]
): string | null {
  const strip = tabs ?? []
  const closing = new Set(closingIds ?? [])
  if (activeId !== null && closing.has(activeId)) return nearestStaying(strip, closing, activeId)
  return strip.some((tab) => !closing.has(tab.id)) ? activeId : null
}
