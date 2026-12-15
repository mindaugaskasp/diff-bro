// What a tag tree places: a row by its id, under the tags it carries.
export interface TagEntry {
  readonly id?: string | undefined
  readonly tags?: readonly string[]
}

// One tag of a sidebar tree, and what sits under it.
export interface TagNode<TEntry extends TagEntry> {
  // The tag as written, a/b/c.
  readonly path: string
  // Its last part.
  readonly label: string
  // What carries exactly this tag.
  readonly items: readonly TEntry[]
  // Everything inside it, each once.
  readonly count: number
  readonly children?: readonly TagNode<TEntry>[]
}
