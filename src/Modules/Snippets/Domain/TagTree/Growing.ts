export interface Growing<TEntry> {
  readonly path: string
  readonly label: string
  readonly items: TEntry[]
  // The same entries, for asking whether one is already among them.
  readonly own: Set<TEntry>
  readonly children: Map<string, Growing<TEntry>>
  readonly all: Set<TEntry>
}
