import { chmodSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import type { LauncherFiles } from '../Application/Ports/LauncherFiles'
import { LAUNCHER_MARK } from '../Domain/GitTool/launcherMark'

const EXECUTABLE = 0o755

function isOwn(path: string): boolean {
  try {
    return readFileSync(path, 'utf8').includes(LAUNCHER_MARK)
  } catch {
    return false
  }
}

export class LauncherFilesGateway implements LauncherFiles {
  // Windows has no executable bit to set.
  public constructor(private readonly isExecutableSet: () => boolean) {}

  public isOccupied(path: string): boolean {
    return existsSync(path) && !isOwn(path)
  }

  public keepScript(path: string, script: string): void {
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, script, 'utf8')
    if (this.isExecutableSet()) chmodSync(path, EXECUTABLE)
  }

  public removeOwn(path: string): void {
    if (!existsSync(path) || isOwn(path)) rmSync(path, { force: true })
  }
}
