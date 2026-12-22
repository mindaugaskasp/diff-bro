export interface OpenedDraft {
  readonly id: null
  readonly initialName: string
  readonly initialContent: string
  readonly initialLanguage: string
  readonly initialTags: string[]
  readonly openedPath: string
  // The folder it was opened from.
  readonly openedFrom: string
}
