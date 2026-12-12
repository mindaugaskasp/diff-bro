// The only key there is picks itself: there is no one else to mean.
function soleKey(known: readonly string[]): string[] {
  const [only] = known
  return known.length === 1 && only ? [only] : []
}

// What stays picked when the keys change: nothing of a key that is gone, the
// key just added, and the only key there is when nothing else is picked.
export function reconciledSelection(
  ...[selected, known, preferred]: [readonly string[], readonly string[], (string | null)?]
): string[] {
  const kept = selected.filter((print) => known.includes(print))
  if (preferred && known.includes(preferred)) {
    return kept.includes(preferred) ? kept : [...kept, preferred]
  }
  return kept.length === 0 ? soleKey(known) : kept
}
