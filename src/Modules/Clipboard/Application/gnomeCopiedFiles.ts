import { fileUrl } from './fileUrl'

// GNOME reads the operation from the first line; without it a paste into Files
// is ignored.
export function gnomeCopiedFiles(paths: readonly string[]): string {
  return `copy\n${paths.map(fileUrl).join('\n')}`
}
