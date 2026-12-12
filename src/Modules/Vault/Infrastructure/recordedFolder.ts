import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const POINTER = 'data-location.json'

// The folder a profile recorded its files were moved to, or null. Nothing
// here imports another file: the seed worker loads it with no bundler.
export function recordedFolder(profile: string): string | null {
  try {
    const kept: unknown = JSON.parse(readFileSync(join(profile, POINTER), 'utf8'))
    const recorded: unknown =
      typeof kept === 'object' && kept !== null ? Reflect.get(kept, 'dir') : null
    return typeof recorded === 'string' && recorded !== '' ? recorded : null
  } catch {
    return null
  }
}
