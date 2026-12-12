// The library in the clear, as it travels in a snippet file or a backup.
export interface BundledSnippet {
  readonly name: string
  readonly content: string
  readonly language: string
  // Carried so a restored secret comes back masked.
  readonly ['secret']: boolean
  readonly tags: string[]
}

export interface SnippetBundle {
  readonly snippets: BundledSnippet[]
  // The colours of the tags the snippets use.
  readonly tags: Record<string, { color: string }>
}
