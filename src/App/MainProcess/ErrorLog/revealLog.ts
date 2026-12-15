import { shell } from 'electron'
import { existsSync } from 'node:fs'
import { currentLogPath } from './currentLogPath'
import { logFolder } from './logFolder'

// A sandbox exit (docs/standards.md, rule 7): the path is main's own, never
// the renderer's.
export async function revealLog(): Promise<void> {
  const path = currentLogPath()
  if (existsSync(path)) {
    shell.showItemInFolder(path)
    return
  }
  await shell.openPath(logFolder())
}
