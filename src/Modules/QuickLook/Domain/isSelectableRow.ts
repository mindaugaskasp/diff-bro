const UNSELECTABLE = new Set(['label', 'notice', 'more'])

export function isSelectableRow(row: { readonly kind: string } | undefined): boolean {
  return row !== undefined && !UNSELECTABLE.has(row.kind)
}
