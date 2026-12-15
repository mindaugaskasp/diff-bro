export interface ComposeLibrary {
  // The id it was kept under; null where the vault refused it.
  readonly create: (draft: {
    name: string
    content: string
    language: string
    tags: readonly string[]
  }) => Promise<string | null>
  readonly update: (
    id: string,
    changes: {
      name: string
      content: string
      language: string
      tags: readonly string[]
      isContentChanged: boolean
    }
  ) => Promise<unknown>
  readonly load: (id: string) => Promise<string | null>
  // False while the stored library cannot be read: a write would replace it.
  readonly isWritable?: () => boolean
}

export interface ComposeLanguages {
  // What a body looks like.
  readonly detect: (text: string) => string
  // The language a choice comes to, auto being what was detected.
  readonly resolve: (chosen: string, detected: string) => string
}
