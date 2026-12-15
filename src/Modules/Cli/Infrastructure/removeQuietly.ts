import { rmSync } from 'node:fs'

export function removeQuietly(directory: string): void {
  try {
    rmSync(directory, { force: true, recursive: true })
  } catch {
    // Already gone, or not this process's to remove.
  }
}
