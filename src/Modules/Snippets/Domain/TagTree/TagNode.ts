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
