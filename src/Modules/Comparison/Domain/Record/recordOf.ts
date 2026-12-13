// What a parsed file holds, as fields to look at: anything that is not an
// object has none.
export function recordOf(parsed: unknown): Readonly<Record<string, unknown>> {
  return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)
    ? { ...parsed }
    : {}
}
