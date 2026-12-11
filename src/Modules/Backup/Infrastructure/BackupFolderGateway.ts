import { mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { err } from '../../../Shared/Kernel/err'
import { ok } from '../../../Shared/Kernel/ok'
import type { Result } from '../../../Shared/Kernel/Result'
import type { BackupFolder, StoredBackup } from '../Application/Ports/BackupFolder'

const OWNER_ONLY = 0o600

function attempt(work: () => void): Result<null, 'failed'> {
  try {
    work()
    return ok(null)
  } catch {
    return err('failed')
  }
}

// The folder is asked for each time: the data directory can be moved while the app runs.
export class BackupFolderGateway implements BackupFolder {
  public constructor(private readonly directory: () => string) {}

  public files(): StoredBackup[] {
    const directory = this.directory()
    try {
      return readdirSync(directory).flatMap((name) => {
        try {
          return [{ name, bytes: statSync(join(directory, name)).size }]
        } catch {
          return []
        }
      })
    } catch {
      return []
    }
  }

  public store(name: string, text: string): Result<null, 'failed'> {
    return attempt(() => {
      mkdirSync(this.directory(), { recursive: true })
      writeFileSync(join(this.directory(), name), text, { mode: OWNER_ONLY })
    })
  }

  public textOf(name: string): string | null {
    try {
      return readFileSync(join(this.directory(), name), 'utf8')
    } catch {
      return null
    }
  }

  public remove(name: string): Result<null, 'failed'> {
    return attempt(() => {
      rmSync(join(this.directory(), name), { force: true })
    })
  }
}
