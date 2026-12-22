// What a snippet document was opened on: an id for one that exists, or the
// fields a new one starts from.
export interface SnippetEditing {
  id: string | null
  readonly initialName?: string | undefined
  readonly initialContent?: string | undefined
  readonly initialTags?: readonly string[] | undefined
  readonly initialLanguage?: string | undefined
}
