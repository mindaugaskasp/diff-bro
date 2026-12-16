// What a tag tree is built from: anything that carries tags and may be
// starred, under the names the store files keep.
export interface Taggable {
  readonly tags?: readonly string[]
  readonly ['favorite']?: boolean
}

export interface TagNode<TEntry> {
  readonly path: string
  readonly label: string
  readonly items: TEntry[]
  // Everything inside the section, at whatever depth, counted once.
  readonly count: number
  readonly children: TagNode<TEntry>[]
  // The empty section this one was folded into its header from, as it was.
  readonly foldedFrom?: TagNode<TEntry>
}

export interface TagTree<TEntry> {
  readonly favorites: TEntry[]
  readonly sections: TagNode<TEntry>[]
  readonly untagged: TEntry[]
}

export interface TreeOptions<TEntry> {
  // The # scope: only this branch, and an entry is placed only under its
  // tags inside it.
  readonly within?: string
  // Each entry once, under all its tags nested in name order.
  readonly isNested?: boolean
  // Which of an entry's tags place it: a snippet's format tag does not,
  // unless the scope is that tag.
  readonly tagsOf?: (entry: TEntry) => readonly string[]
}
