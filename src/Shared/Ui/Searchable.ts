// What a query is matched against: a name, then tags, then a language.
export interface Searchable {
  readonly name?: unknown
  readonly tags?: readonly unknown[] | null | undefined
  readonly lang?: unknown
}
