const DIFF_PANELS = new Set(['home', 'diffs'])

interface Seen {
  readonly query: unknown
  readonly panel: string
  readonly name: string
}

// The sample is found where what was typed is part of its name, in the
// diffs or on Home; a search by tag finds nothing here.
export function isSampleFound({ query, panel, name }: Seen): boolean {
  const typed = (typeof query === 'string' ? query : '').trim().toLowerCase()
  if (typed === '' || typed.startsWith('#') || name === '') return false
  return DIFF_PANELS.has(panel) && name.toLowerCase().includes(typed)
}
