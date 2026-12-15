export interface EntryFilter {
  // A part of the name, in any case.
  readonly query?: string | undefined
  // Every one of them must be on the entry.
  readonly tags?: readonly string[] | undefined
}
