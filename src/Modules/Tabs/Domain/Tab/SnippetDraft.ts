// What a snippet opens with: a saved one by its id, or the fields of a
// draft that has none yet.
export interface SnippetDraft {
  readonly id: string | null
  readonly initialName?: string | undefined
  readonly initialContent?: string | undefined
  readonly initialLanguage?: string | undefined
  readonly initialTags?: readonly string[] | undefined
  // The file it was opened from.
  readonly openedPath?: string | undefined
  // That file's folder.
  readonly openedFrom?: string | undefined
}
