import type { SnippetFileError } from './snippetFile'

// Catalogue keys, never sentences: Domain has no translator.
export const SNIPPET_FILE_ERROR_KEYS: Readonly<Record<SnippetFileError, string>> = {
  nothing: 'copyAsFile.nothing',
  secret: 'copyAsFile.secret',
  empty: 'copyAsFile.empty'
}
