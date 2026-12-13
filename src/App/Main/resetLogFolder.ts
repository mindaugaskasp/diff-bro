import { rmSync } from 'node:fs'
import { logPointerPath } from './logPointerPath'

// Back to the default folder.
export function resetLogFolder(): void {
  try {
    rmSync(logPointerPath(), { force: true })
  } catch {
    // A pointer that cannot be removed is a folder in its place: nothing to undo.
  }
}
