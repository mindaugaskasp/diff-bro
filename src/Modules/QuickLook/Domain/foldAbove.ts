import type { Fold } from './foldHeader'

const isFold = (kind: string): kind is Fold => kind === 'tools' || kind === 'library'

export function foldAbove(
  rows: readonly { readonly kind: string }[],
  selected: number
): Fold | null {
  const folds = rows
    .slice(0, selected + 1)
    .map((row) => row.kind)
    .filter(isFold)
  return folds.at(-1) ?? null
}
