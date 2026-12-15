import { SNIPPET_FILE_EXTENSION } from './snippetFileExtension'

const FALLBACK = 'diffbro-snippets'

// The name a save dialog starts with: what was asked for, with every run of
// characters a file name should not hold made one underscore.
export function snippetFileName(asked: unknown): string {
  const name = typeof asked === 'string' && asked !== '' ? asked : FALLBACK
  return `${name.replaceAll(/[^\w.-]+/gu, '_')}.${SNIPPET_FILE_EXTENSION}`
}
