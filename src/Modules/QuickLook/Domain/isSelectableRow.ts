// The selection lands on any row but a label.
export function isSelectableRow(row: { readonly kind: string } | undefined): boolean {
  return row !== undefined && row.kind !== 'label'
}
