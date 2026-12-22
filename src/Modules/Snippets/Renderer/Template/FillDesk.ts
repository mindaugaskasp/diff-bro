export interface FillDesk {
  readonly shouldPrefillDates: () => boolean
  readonly locale: () => string
  readonly copyText: (text: string) => Promise<unknown>
  readonly showNotice: (text: string) => void
  // What the last fill-in was for.
  readonly noteFill: (snippetId: string | null) => void
}
