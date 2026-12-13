interface Fold {
  // Measured width per id, its gap included.
  readonly widths: Readonly<Record<string, number>>
  readonly available: number
  // Least important first.
  readonly order: readonly string[]
  readonly pinned?: readonly string[]
  // The overflow control, counted once something has folded: an empty menu
  // is not drawn.
  readonly trigger?: number
}

const sumOf = (widths: readonly number[]): number => widths.reduce((sum, width) => sum + width, 0)

// Which items a bar folds away, from the front of the order. A pinned id
// never folds: a bar whose primary action can vanish into a menu is the
// bug, not the fix.
export function foldedIds({ widths, available, order, pinned = [], trigger = 0 }: Fold): string[] {
  const total = sumOf(Object.values(widths))
  if (!(available > 0) || total <= available) return []
  const foldable = order.flatMap((id) => {
    const width = widths[id]
    return width === undefined || pinned.includes(id) ? [] : [{ id, width }]
  })
  // The trigger appears with the first fold and stays in the budget from
  // then on, or the last fold lands one control short.
  const enough = foldable.findIndex(
    (_fold, count) =>
      total - sumOf(foldable.slice(0, count).map((fold) => fold.width)) + trigger <= available
  )
  return foldable.slice(0, enough === -1 ? foldable.length : enough).map((fold) => fold.id)
}
