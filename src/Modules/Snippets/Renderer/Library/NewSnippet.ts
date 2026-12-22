// A snippet as it is typed, before it is sealed.
export interface NewSnippet {
  readonly name?: string | null | undefined
  readonly content: string
  readonly language?: string | undefined
  readonly tags?: readonly string[] | undefined
  // Colours picked for tags the registry does not know yet.
  readonly tagColors?: Readonly<Record<string, string>> | undefined
  readonly isSecret?: boolean | undefined
  // The new-row highlight means "a person made this", so seeding, importing
  // and restoring pass false.
  readonly shouldMark?: boolean | undefined
}
