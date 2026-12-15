import { fileUrl } from './fileUrl'

export function uriList(paths: readonly string[]): string {
  return paths.map(fileUrl).join('\r\n')
}
