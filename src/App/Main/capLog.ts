// The day's log with the entry added, its oldest whole entries dropped
// until it fits.
export function capLog(
  ...[existing, entry, maxBytes]: [string | null | undefined, string, number]
): string {
  const combined = (existing ?? '') + entry
  if (combined.length <= maxBytes) return combined
  if (entry.length >= maxBytes) return entry
  const kept = { text: combined }
  while (kept.text.length > maxBytes) {
    const next = kept.text.indexOf('\n[', 1)
    if (next === -1) break
    kept.text = kept.text.slice(next + 1)
  }
  return kept.text
}
