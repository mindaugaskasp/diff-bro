// Who a diff was sealed for, and when. Only the fingerprint is kept: a name
// is looked up in the trust store, so renaming a key renames it here too.
export interface ShareRecord {
  readonly fp: string
  readonly at: number
}
