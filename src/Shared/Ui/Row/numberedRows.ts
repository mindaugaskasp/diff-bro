// Order reset to 0…n-1 as given, closing any gap a deletion left.
export function numberedRows<TRow extends object>(
  rows: readonly TRow[]
): (TRow & { order: number })[] {
  return rows.map((row, order) => ({ ...row, order }))
}
