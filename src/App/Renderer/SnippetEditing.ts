// What a snippet document was opened on: an id for one that exists, or the
// fields a new one starts from.
export interface SnippetEditing {
  id: string | null
  readonly initialName?: string
  readonly initialContent?: string
  readonly initialTags?: string[]
  readonly initialLanguage?: string
}

export interface DraftFields {
  readonly name: string
  readonly content: string
  readonly tags: string[]
  readonly language: string
}
