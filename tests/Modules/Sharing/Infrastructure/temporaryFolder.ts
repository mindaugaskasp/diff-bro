import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// A folder for one test, never the user's own.
export function temporaryFolder(): string {
  return mkdtempSync(join(tmpdir(), 'diffbro-sharing-module-'))
}

export function removeFolder(folder: string): void {
  rmSync(folder, { recursive: true, force: true })
}
