import { chmodSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { err } from '../../../Shared/Kernel/err'
import { ok } from '../../../Shared/Kernel/ok'
import type { Result } from '../../../Shared/Kernel/Result'
import { SHIM_MARK } from '../Domain/Shim/shimMark'
import { shimScript } from '../Domain/Shim/shimScript'
import { isOnPath } from './isOnPath'
import { type Place, shimTarget } from './shimTarget'

export interface ShimPlace extends Place {
  // Absent, nothing is known about what would be written now.
  readonly exePath?: string | undefined
  readonly entryPath?: string | null | undefined
}

export interface ShimStatus {
  readonly isInstalled: boolean
  readonly target: string
  readonly isOnPath: boolean
  // Installed, but no longer what would be written now.
  readonly isStale: boolean
}

export type ShimError = 'foreign-file' | 'write-failed'

const EXECUTABLE = 0o755

function textAt(path: string): string | null {
  try {
    return readFileSync(path, 'utf8')
  } catch {
    return null
  }
}

// An unrelated diffbro on PATH is the user's, not this app's to replace or remove.
function isForeign(target: string): boolean {
  return existsSync(target) && textAt(target)?.includes(SHIM_MARK) !== true
}

// The shim that puts `diffbro` on PATH: a tiny script that starts the
// installed app with the arguments appended.
export class ShimGateway {
  public constructor(private readonly place: () => ShimPlace) {}

  // A shim is written only on install, so comparing against what would be
  // written now is the only way to tell that a reinstall is worth it.
  public status(): ShimStatus {
    const place = this.place()
    const target = shimTarget(place)
    const written = isForeign(target) ? null : textAt(target)
    const isStale = written !== null && Boolean(place.exePath) && written !== this.script()
    return { isInstalled: written !== null, target, isOnPath: isOnPath(target), isStale }
  }

  // Answers with the path written.
  public install(): Result<string, ShimError> {
    const place = this.place()
    const target = shimTarget(place)
    if (isForeign(target)) return err('foreign-file')
    try {
      mkdirSync(dirname(target), { recursive: true })
      writeFileSync(target, this.script(), 'utf8')
      // Windows has no exec bit, on the target or on the host.
      if (place.platform !== 'win32' && process.platform !== 'win32') chmodSync(target, EXECUTABLE)
      return ok(target)
    } catch {
      return err('write-failed')
    }
  }

  public remove(): Result<null, ShimError> {
    const target = shimTarget(this.place())
    if (isForeign(target)) return err('foreign-file')
    try {
      rmSync(target, { force: true })
      return ok(null)
    } catch {
      return err('write-failed')
    }
  }

  private script(): string {
    const { exePath = '', platform, entryPath } = this.place()
    return shimScript({ exePath, platform, entryPath })
  }
}
