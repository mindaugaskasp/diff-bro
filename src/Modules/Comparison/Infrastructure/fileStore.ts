import { readFile, stat, writeFile } from 'node:fs/promises'
import type { FileStore } from '../Application/Ports/FileStore'

export const fileStore: FileStore = {
  sizeOf: async (path) => (await stat(path)).size,
  isFile: async (path) => {
    try {
      return (await stat(path)).isFile()
    } catch {
      return false
    }
  },
  bytesAt: (path) => readFile(path),
  keepText: (path, text) => writeFile(path, text, 'utf8')
}
