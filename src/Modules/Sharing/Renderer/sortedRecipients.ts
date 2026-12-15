const nameOf = (key: { readonly label?: unknown }): string =>
  typeof key.label === 'string' ? key.label : ''

// By name, whatever its case, in place of the order the trust store holds.
// Sorted here and never on disk, so the crypto path does not notice.
export function sortedRecipients<TKey extends { readonly label?: unknown }>(
  keys: readonly TKey[] | null | undefined
): TKey[] {
  return (keys ?? []).toSorted((first, second) =>
    nameOf(first).localeCompare(nameOf(second), undefined, { sensitivity: 'base' })
  )
}
