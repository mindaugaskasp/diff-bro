import { readFile, stat, writeFile } from 'node:fs/promises'
import type { SnippetFileStore } from '../Application/Ports/SnippetFileStore'

export const snippetFileStore: SnippetFileStore = {
  sizeOf: async (path) => (await stat(path)).size,
  textAt: (path) => readFile(path, 'utf8'),
  keepText: (path, text) => writeFile(path, text)
}
