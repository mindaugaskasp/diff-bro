const partsOf = (version: unknown): number[] =>
  String(version)
    .split('.')
    .map((part) => Number.parseInt(part, 10) || 0)

// Negative, nought or positive, as the first version is older than, the
// same as or newer than the second. A part missing or unreadable is
// nought.
export function compareVersions(first: unknown, second: unknown): number {
  const [left, right] = [partsOf(first), partsOf(second)]
  const length = Math.max(left.length, right.length)
  const place = [...Array.from({ length }).keys()].find(
    (part) => (left[part] ?? 0) !== (right[part] ?? 0)
  )
  return place === undefined ? 0 : (left[place] ?? 0) - (right[place] ?? 0)
}
