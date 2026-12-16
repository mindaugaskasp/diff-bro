const UNSELECTABLE = new Set(['label', 'notice'])

export function isSelectableRow(row: { readonly kind: string } | undefined): boolean {
  return row !== undefined && !UNSELECTABLE.has(row.kind)
}
