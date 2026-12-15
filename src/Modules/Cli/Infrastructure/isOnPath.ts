import { delimiter, dirname } from 'node:path'

// Whether the shim's own directory is one the shell searches.
export function isOnPath(target: string, pathText: string = process.env['PATH'] ?? ''): boolean {
  return pathText.split(delimiter).includes(dirname(target))
}
