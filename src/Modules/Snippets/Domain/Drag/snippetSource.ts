import { isSecret } from '../Secret/isSecret'
import { untitledName } from '../Name/untitledName'

interface Sourced {
  readonly id: string
  readonly name?: string | null
  readonly ['secret']?: unknown
}

// The shape pasted text produces, and the id that keeps the side live.
export interface SnippetSide {
  readonly path: null
  readonly name: string
  readonly content: string
  readonly snippetId: string
}

// The side a dropped snippet becomes; null when it must not be compared. A
// secret never is: the mask exists so the text is not on screen, and a diff
// pane is the largest screen there is.
export function snippetSource(
  entry: Sourced | null | undefined,
  content: string | null | undefined
): SnippetSide | null {
  if (!entry || typeof content !== 'string' || isSecret(entry)) return null
  const name = (entry.name ?? '').trim()
  return { path: null, name: name === '' ? untitledName() : name, content, snippetId: entry.id }
}
