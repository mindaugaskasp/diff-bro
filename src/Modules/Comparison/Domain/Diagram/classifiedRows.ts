import type { GraphStatus } from './GraphStatus'
interface Sides<TRow> {
  readonly before: readonly TRow[]
  readonly after: readonly TRow[]
}

type Classified<TRow, TChange> = TRow & { readonly status: GraphStatus } & Partial<TChange>

// Each row of the after side as same, changed or added, then each row only
// the before side has, as removed.
export function classifiedRows<TRow extends object, TChange extends object>(
  ...[sides, keyOf, changeOf]: [
    Sides<TRow>,
    (row: TRow) => string,
    (was: TRow, now: TRow) => TChange | null
  ]
): Classified<TRow, TChange>[] {
  const left = new Map(sides.before.map((row) => [keyOf(row), row]))
  const right = new Map(sides.after.map((row) => [keyOf(row), row]))
  const kept = [...right].map(([key, now]): Classified<TRow, TChange> => {
    const was = left.get(key)
    if (!was) return { ...now, status: 'added' }
    const change = changeOf(was, now)
    return change ? { ...now, status: 'changed', ...change } : { ...now, status: 'same' }
  })
  const gone = [...left].filter(([key]) => !right.has(key))
  return [
    ...kept,
    ...gone.map(([, was]): Classified<TRow, TChange> => ({ ...was, status: 'removed' }))
  ]
}
