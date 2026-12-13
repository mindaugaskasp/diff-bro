// The selection with one tag added or taken out, as a new selection.
export function toggledTags(active: readonly string[] | undefined, name: string): string[] {
  const selected = active ?? []
  return selected.includes(name) ? selected.filter((tag) => tag !== name) : [...selected, name]
}
