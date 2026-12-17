// What a query is matched against: a name, then tags and aliases, then a
// language. An alias is found and never shown.
export interface Searchable {
  readonly name?: unknown
  readonly tags?: readonly unknown[] | null | undefined
  readonly aliases?: readonly unknown[] | null | undefined
  readonly lang?: unknown
}
