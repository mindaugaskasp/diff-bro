import type { Result } from '../../../Shared/Kernel/Result'
import { ok } from '../../../Shared/Kernel/ok'
import { hasConflictMarkers } from '../Domain/ConflictEntry/hasConflictMarkers'
import { isBinary } from '../Domain/ConflictEntry/isBinary'
import type { ConflictAnswerService } from './ConflictAnswerService'
import type { ConflictWalkService, Located } from './ConflictWalkService'
import type { Launched, MergeShown } from './Launched'
import type { MergeLaunchService } from './MergeLaunchService'
import type { MergeFiles } from './Ports/MergeFiles'
import type { StagesService } from './StagesService'

export interface RunPorts {
  readonly walk: ConflictWalkService
  readonly answers: ConflictAnswerService
  readonly launch: MergeLaunchService
  readonly stages: StagesService
  readonly files: MergeFiles
  readonly textOf: (bytes: Uint8Array) => string
}

type Place = Pick<MergeShown, 'conflicts' | 'at' | 'position' | 'total'>

interface Given {
  readonly merged: string
  readonly content: string
  readonly found: Located | null
}

// A `git mergetool` launch, from the file git named to what the window is
// shown, and the answers a window gives it.
export class MergeRunService {
  // Where the launch's own file sits in its repository, so its write is
  // recorded in the list as one out of order is.
  private launchRel: string | null = null

  public constructor(private readonly ports: RunPorts) {}

  public async launch(merged: string): Promise<Launched> {
    const { files, textOf, walk } = this.ports
    const { bytes } = files.copyAt(merged)
    if (bytes === null) return { kind: 'refused', key: 'cliErrors.merge-unreadable' }
    // git calls the tool for a binary conflict too, and leaves it unmarked.
    if (isBinary(bytes)) return { kind: 'refused', key: 'cliErrors.merge-binary' }
    const found = await walk.locate(merged)
    this.launchRel = found?.rel ?? null
    return this.shownOrReleased({ merged, content: textOf(bytes), found })
  }

  // Save targets the row the view has open. The launch's own file goes
  // through the launch's fence even when the list opened it: only that fence
  // releases the launcher.
  public async save(text: unknown): Promise<Result<{ path: string | null }, string>> {
    const { answers, launch, walk } = this.ports
    const open = answers.openRel()
    if (open !== null && open !== this.launchRel) {
      const written = await answers.writeOpen(text)
      return written.ok ? ok({ path: null }) : written
    }
    answers.clearOpen()
    const written = launch.write(text)
    if (written.ok) walk.markResolved(this.launchRel)
    return written
  }

  // Declining is an answer too. Backing out of a row opened out of order is
  // not: git is still waiting on another file, and nothing was declined.
  public cancel(): Result<null, 'no-merge'> {
    const { answers, launch, walk } = this.ports
    const open = answers.openRel()
    answers.clearOpen()
    if (open !== null && open !== this.launchRel) return ok(null)
    walk.end()
    return launch.cancel()
  }

  // Answering the launch's own row writes it directly, which would leave the
  // launch armed and the terminal waiting: so the launch is spent here.
  public async take(
    index: unknown,
    side: unknown
  ): Promise<Result<{ isCurrent: boolean }, string>> {
    const { answers, launch } = this.ports
    const taken = await answers.takeSide(index, side === 'theirs' ? 'theirs' : 'ours')
    if (!taken.ok) return taken
    const isCurrent = taken.value === this.launchRel
    const merged = isCurrent ? launch.pending() : null
    if (merged !== null) {
      launch.end()
      launch.release(merged, 'written')
    }
    return ok({ isCurrent })
  }

  // A file answered out of order has no markers left, so that is asked before
  // the marker check: refused there, no sentinel would be left and the
  // terminal would wait out the launcher on a decision already made.
  private async shownOrReleased(given: Given): Promise<Launched> {
    const { files, launch } = this.ports
    const { merged, content, found } = given
    const place = await this.placeOf(found)
    if (place === 'answered') {
      launch.release(merged, 'written')
      return { kind: 'released' }
    }
    // Nothing to decide is not "resolved": a file with no markers is one
    // this tool has no business rewriting.
    if (!hasConflictMarkers(content)) {
      return { kind: 'refused', key: 'cliErrors.merge-no-conflicts' }
    }
    launch.begin(merged)
    const sides = found ? await this.ports.stages.stagesOf(found.root, found.rel) : null
    const named = { name: 'merge' as const, fileName: files.nameOf(merged), content }
    return { kind: 'shown', shown: { ...named, ...sides, ...place } }
  }

  // No repository behind a launch means the list of the run before it, and
  // the row that run had open, must not survive into it: left standing, this
  // launch's Save would write that repository's file. The list decides the
  // position: a count of launches is one only while a single walk is all
  // that ever happened.
  private async placeOf(found: Located | null): Promise<Place | 'answered'> {
    const { walk, answers } = this.ports
    if (!found) {
      walk.end()
      answers.clearOpen()
      return { conflicts: [], at: -1 }
    }
    await walk.begin(found.root)
    const { index, isResolved } = walk.placeOf(found.rel)
    if (isResolved) return 'answered'
    const conflicts = walk.rows()
    const total = conflicts.length
    return total > 0
      ? { conflicts, at: index, position: index + 1, total }
      : { conflicts, at: index }
  }
}
