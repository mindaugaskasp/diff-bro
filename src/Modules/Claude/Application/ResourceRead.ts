export interface ResourceRead {
  // Null when there is no such resource, or it is not shared.
  readonly contents: { readonly uri: string; readonly text: string }[] | null
  readonly touched: string | null
}
