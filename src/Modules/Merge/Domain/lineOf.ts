// The 1-based line where some lines next occur in a text, at or after a
// line; or null. A side is the file as git stores it, so its lines are split
// on either ending: a region's lines came through a parser that stripped it.
export function lineOf(
  ...[text, lines, from = 1]: [string, readonly string[], number?]
): number | null {
  if (lines.length === 0) return null
  const held = text.split(/\r?\n/)
  for (let start = Math.max(from - 1, 0); start <= held.length - lines.length; start += 1) {
    if (lines.every((line, offset) => held[start + offset] === line)) return start + 1
  }
  return null
}
