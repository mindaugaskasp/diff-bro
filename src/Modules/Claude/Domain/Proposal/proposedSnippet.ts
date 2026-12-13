type Fields = Readonly<Record<string, unknown>>

export interface ProposedSnippet {
  readonly name: string
  readonly content: string
  // Absent when Claude named none, or one the editor does not know.
  readonly language: string | undefined
  readonly tags: string[] | undefined
}

const textOf = (given: unknown): string => (typeof given === 'string' ? given : '')

function tagsOf(given: unknown): string[] | undefined {
  return Array.isArray(given) ? given.map(String) : undefined
}

// A proposal's body, as the snippet it would become.
export function proposedSnippet(body: Fields): ProposedSnippet {
  const language = body['language']
  return {
    name: textOf(body['name']),
    content: textOf(body['content']),
    language: typeof language === 'string' ? language : undefined,
    tags: tagsOf(body['tags'])
  }
}
