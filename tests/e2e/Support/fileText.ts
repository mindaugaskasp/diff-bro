import { readFileSync } from 'node:fs'

// expect.poll fails at once when its callback throws, so a file not yet written reads as null.
export function fileText(path: string): string | null {
  try {
    return readFileSync(path, 'utf8')
  } catch {
    return null
  }
}
