import type { NewSnippet } from './NewSnippet'

export interface SnippetEdit extends Omit<NewSnippet, 'shouldMark'> {
  // The superseded box goes into the history.
  readonly isContentChanged?: boolean | undefined
}
