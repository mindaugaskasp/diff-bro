import type { Result } from '../../../Shared/Kernel/Result'
import { err } from '../../../Shared/Kernel/err'
import { ok } from '../../../Shared/Kernel/ok'
import { isBinary } from '../Domain/ConflictEntry/isBinary'
import { MAX_MERGE_BYTES } from '../Domain/ConflictEntry/maxMergeBytes'
import { stageVector } from '../Domain/Git/stageVector'
import type { ConflictWalkService } from './ConflictWalkService'
import type { Opened } from './Opened'
import type { Git } from './Ports/Git'
import type { MergeFiles } from './Ports/MergeFiles'
import type { StagesService } from './StagesService'

export interface AnswerPorts {
  readonly walk: ConflictWalkService
  readonly stages: StagesService
  readonly git: Git
  readonly files: MergeFiles
  readonly textOf: (bytes: Uint8Array) => string
}

const messageOf = (fault: unknown): string =>
  fault instanceof Error ? fault.message : String(fault)

// Answering a row of the list other than by the launch's own Save: a whole
// file from one side of the index, or a file opened out of git's order and
// written when it is saved.
export class ConflictAnswerService {
  // The row the view is editing, when it was opened from the list.
  private opened: string | null = null

  public constructor(private readonly ports: AnswerPorts) {}

  public openRel(): string | null {
    return this.opened
  }

  public clearOpen(): void {
    this.opened = null
  }

  // Stage 2 is ours, 3 theirs. Bytes, never decoded text: a binary row
  // promises "pick a side", and a side that came back through a decode would
  // be written back corrupted.
  public async takeSide(index: unknown, side: 'ours' | 'theirs'): Promise<Result<string, string>> {
    const { walk, git, files } = this.ports
    const entry = await walk.verifiedEntry(index)
    if (!entry) return err('gone')
    const stage = await git.runBytes(stageVector(side === 'theirs' ? 3 : 2, entry.rel), entry.root)
    if (!stage.isDone || stage.bytes.byteLength > MAX_MERGE_BYTES) return err('unreadable')
    try {
      files.keepBytes(files.inFolder(entry.root, entry.rel), stage.bytes)
    } catch (fault) {
      return err(messageOf(fault))
    }
    walk.markResolved(entry.rel)
    return ok(entry.rel)
  }

  // Main remembers which row is open: that is what a later write targets.
  public async openAt(index: unknown): Promise<Result<Opened, 'blocked'>> {
    const { walk, files, stages, textOf } = this.ports
    const entry = await walk.verifiedEntry(index)
    if (!entry || entry.state === 'blocked') return err('blocked')
    const { bytes } = files.copyAt(files.inFolder(entry.root, entry.rel))
    if (!bytes || isBinary(bytes)) return err('blocked')
    this.opened = entry.rel
    const place = { position: walk.placeOf(entry.rel).index + 1, total: walk.rows().length }
    const sides = await stages.stagesOf(entry.root, entry.rel)
    return ok({ fileName: entry.name, content: textOf(bytes), ...place, ...sides })
  }

  // Writes the row that is open. Checked again on the way in.
  public async writeOpen(text: unknown): Promise<Result<null, string>> {
    const { walk, files } = this.ports
    if (this.opened === null || typeof text !== 'string') return err('no-merge')
    const entry = await walk.verifiedEntry(walk.placeOf(this.opened).index)
    if (!entry) return err('gone')
    try {
      files.keepText(files.inFolder(entry.root, entry.rel), text)
    } catch (fault) {
      return err(messageOf(fault))
    }
    walk.markResolved(entry.rel)
    this.opened = null
    return ok(null)
  }
}
