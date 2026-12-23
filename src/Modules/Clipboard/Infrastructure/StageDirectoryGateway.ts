import { lstat, mkdtemp, readdir, rm, stat, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { err } from '../../../Shared/Kernel/err'
import { ok } from '../../../Shared/Kernel/ok'
import type { Result } from '../../../Shared/Kernel/Result'
import type { FileStage, StageError } from '../Application/Ports/FileStage'
import { COPY_LIMITS } from '../Domain/copyLimits'
import { safeName } from '../Domain/safeName'
import { STAGE_TTL_MS } from '../Domain/stageTtlMs'

const STAGE_PREFIX = 'diffbro-clipboard-'
const SLOT_PREFIX = 'c-'
const OWNER_ONLY = 0o600

interface Slot {
  readonly path: string
  readonly bytes: number
}

async function isDirectory(path: string): Promise<boolean> {
  try {
    return (await stat(path)).isDirectory()
  } catch {
    return false
  }
}

async function namesIn(directory: string): Promise<string[]> {
  try {
    return await readdir(directory)
  } catch {
    return []
  }
}

// Something that vanished under the caller needs no removing.
async function removeQuietly(remove: () => Promise<void>): Promise<void> {
  try {
    await remove()
  } catch {
    // Vanished, or not this process's to remove.
  }
}

// Staged files under the OS temp directory. The directory is made with mkdtemp
// and never has a fixed name: the temp directory is shared on Linux, a fixed
// name is one another local user can create first, and mkdir does not chmod a
// directory that already exists. mkdtemp fails before it adopts anything.
export class StageDirectoryGateway implements FileStage {
  // One per process, so a second copy lands beside the first.
  private directory: string | null = null
  private slots: Slot[] = []

  public constructor(
    private readonly temporaryRoot: () => string,
    private readonly stagedBytes: number = COPY_LIMITS.stagedBytes
  ) {}

  // Each copy gets a slot of its own, so two files with one title cannot
  // collide and the name seen on paste is the name it was given.
  public async stage(name: string, bytes: Uint8Array): Promise<Result<string, StageError>> {
    if (bytes.length === 0) return err('empty')
    if (bytes.length > COPY_LIMITS.fileBytes) return err('too-large')
    const directory = await this.ownDirectory()
    await this.prune(directory)
    await this.makeRoomFor(bytes.length)
    const slot = await mkdtemp(join(directory, SLOT_PREFIX))
    this.slots.push({ path: slot, bytes: bytes.length })
    const path = join(slot, safeName(name))
    await writeFile(path, bytes, { mode: OWNER_ONLY })
    return ok(path)
  }

  // Only entries with the prefix are touched, and by lstat: a symlink someone
  // planted is unlinked, never followed.
  public async sweep(): Promise<void> {
    const root = this.temporaryRoot()
    const staged = (await namesIn(root)).filter((name) => name.startsWith(STAGE_PREFIX))
    await Promise.all(
      staged.map((name) =>
        removeQuietly(async () => {
          const path = join(root, name)
          await rm(path, { force: true, recursive: (await lstat(path)).isDirectory() })
        })
      )
    )
    this.directory = null
    this.slots = []
  }

  // Oldest first; a slot its half hour already removed costs nothing to drop.
  private async makeRoomFor(incoming: number): Promise<void> {
    let held = this.slots.reduce((total, slot) => total + slot.bytes, incoming)
    while (held > this.stagedBytes) {
      const [oldest, ...newer] = this.slots
      if (!oldest) return
      this.slots = newer
      held -= oldest.bytes
      await rm(oldest.path, { force: true, recursive: true })
    }
  }

  // Made again when it has gone: a temp cleaner can remove it while the app
  // runs, and a remembered path to a deleted directory would fail every copy.
  private async ownDirectory(): Promise<string> {
    if (this.directory !== null && (await isDirectory(this.directory))) return this.directory
    this.directory = await mkdtemp(join(this.temporaryRoot(), STAGE_PREFIX))
    return this.directory
  }

  private async prune(directory: string): Promise<void> {
    const cutoff = Date.now() - STAGE_TTL_MS
    await Promise.all(
      (await namesIn(directory)).map((name) =>
        removeQuietly(async () => {
          const path = join(directory, name)
          if ((await stat(path)).mtimeMs < cutoff) await rm(path, { force: true, recursive: true })
        })
      )
    )
  }
}
