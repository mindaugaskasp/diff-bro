// What a tag tree places: a row by its id, under the tags it carries.
export interface TagEntry {
  readonly id?: string | undefined
  readonly tags?: readonly string[]
}
