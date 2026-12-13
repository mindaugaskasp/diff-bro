import type { ConflictEntry } from '../Domain/ConflictEntry/ConflictEntry'
import { conflictEntries } from '../Domain/ConflictEntry/conflictEntries'
import { isRepoRelative } from '../Domain/ConflictEntry/isRepoRelative'
import { nulPaths } from '../Domain/Git/nulPaths'
import { pathInRepositoryVector } from '../Domain/Git/pathInRepositoryVector'
import { pickedEntry } from '../Domain/ConflictEntry/pickedEntry'
import { repositoryRootVector } from '../Domain/Git/repositoryRootVector'
import { unmergedVector } from '../Domain/Git/unmergedVector'
import type { ConflictRow } from './ConflictRow'
import type { Git } from './Ports/Git'
import type { MergeFiles } from './Ports/MergeFiles'

interface Walk {
  readonly root: string
  readonly resolved: Set<string>
  entries: ConflictEntry[]
}

export interface Located {
  readonly root: string
  readonly rel: string
}

// Custody of the conflict list for one `git mergetool` run. git walks the
// files one launch at a time and only main survives between them, so the
// list, the repository root and what was already answered are kept here. A
// window names a file by its index into the list, never by name.
export class ConflictWalkService {
  private walk: Walk | null = null

  public constructor(
    private readonly git: Git,
    private readonly files: MergeFiles
  ) {}

  // The repository holding a launch's file, and where the file sits in it.
  // Null when git will not claim it: a tool run by hand, a file in no
  // repository. git spells the place itself; computing it is the fallback
  // for a file git does not track.
  public async locate(merged: string): Promise<Located | null> {
    const folder = this.files.folderOf(merged)
    const root = (await this.git.run(repositoryRootVector(), folder)).output.trim()
    if (root === '') return null
    const named = await this.git.run(pathInRepositoryVector(merged), folder)
    const spelled = named.isDone ? nulPaths(named.output)[0] : undefined
    const rel = named.isDone ? (spelled ?? '') : this.files.relativeTo(root, merged)
    return isRepoRelative(rel) ? { root, rel } : null
  }

  // Built again on every launch, so a file answered outside the app between
  // two launches drops out by itself.
  public async begin(root: string): Promise<void> {
    const resolved = this.walk?.root === root ? this.walk.resolved : new Set<string>()
    const paths = await this.unmergedPaths(root)
    const copyOf = (rel: string): ReturnType<MergeFiles['copyAt']> =>
      this.files.copyAt(this.files.inFolder(root, rel))
    this.walk = { root, resolved, entries: conflictEntries({ paths, copyOf, resolved }) }
  }

  public end(): void {
    this.walk = null
  }

  public rows(): ConflictRow[] {
    return (this.walk?.entries ?? []).map(({ name, dir, tally, state }) => ({
      name,
      dir,
      tally,
      state
    }))
  }

  // Where a file sits in the list, and whether it was already answered.
  public placeOf(rel: string): { index: number; isResolved: boolean } {
    const index = (this.walk?.entries ?? []).findIndex((entry) => entry.rel === rel)
    return { index, isResolved: this.walk?.resolved.has(rel) ?? false }
  }

  public markResolved(rel: string | null): void {
    if (!this.walk || rel === null) return
    this.walk.resolved.add(rel)
    this.walk.entries = this.walk.entries.map((entry) =>
      entry.rel === rel ? { ...entry, state: 'done', tally: 0 } : entry
    )
  }

  // The row a window named, checked when it is used and never when it was
  // listed: a file can stop being unmerged in between, and a stale row fails
  // closed before anything is written over it.
  public async verifiedEntry(index: unknown): Promise<(ConflictEntry & Located) | null> {
    const walk = this.walk
    const entry = pickedEntry(walk?.entries ?? [], index)
    if (!walk || !entry) return null
    const paths = await this.unmergedPaths(walk.root)
    return paths.includes(entry.rel) ? { ...entry, root: walk.root } : null
  }

  private async unmergedPaths(root: string): Promise<string[]> {
    const listed = await this.git.run(unmergedVector(), root)
    return listed.isDone ? nulPaths(listed.output).filter(isRepoRelative) : []
  }
}
