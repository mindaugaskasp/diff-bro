import { copyFileSync, existsSync, mkdirSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { StorageFolder } from '../Application/Ports/StorageFolder'
import { plannedCopies } from '../Domain/plannedCopies'
import { TRAVELLING_FILES } from '../Domain/travellingFiles'
import { recordedFolder } from './recordedFolder'

const POINTER = 'data-location.json'

// This install's files can live in a folder the person chose, and so survive
// a reinstall. A pointer in the profile records where.
export class StorageFolderGateway implements StorageFolder {
  private current: string | null = null

  public constructor(public readonly profile: () => string) {}

  public folder(): string {
    if (this.current !== null) return this.current
    const folder = recordedFolder(this.profile()) ?? this.profile()
    mkdirSync(folder, { recursive: true })
    this.current = folder
    return folder
  }

  public fileAt(name: string): string {
    return join(this.folder(), name)
  }

  // Never destructive: a displaced file is renamed aside, not overwritten.
  public moveTo(folder: string, isSourceWinning: boolean): string {
    const from = this.folder()
    mkdirSync(folder, { recursive: true })
    const move = { files: TRAVELLING_FILES, hasFile: existsSync, from, to: folder, join }
    const copies = folder === from ? [] : plannedCopies({ ...move, isSourceWinning })
    for (const copy of copies) {
      if (copy.displace !== null) renameSync(copy.to, copy.displace)
      copyFileSync(copy.from, copy.to)
    }
    writeFileSync(join(this.profile(), POINTER), JSON.stringify({ dir: folder }, null, 2))
    this.current = folder
    return folder
  }
}
