export interface Growing<TEntry> {
  readonly path: string
  readonly label: string
  readonly items: TEntry[]
  readonly children: Map<string, Growing<TEntry>>
  readonly all: Set<TEntry>
}
