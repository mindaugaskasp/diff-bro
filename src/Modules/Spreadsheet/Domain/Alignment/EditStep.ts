// Both entries where the sides match; one where only that side has the entry.
export type EditStep<TEntry> =
  | { readonly left: TEntry; readonly right: TEntry }
  | { readonly left: TEntry; readonly right: null }
  | { readonly left: null; readonly right: TEntry }
