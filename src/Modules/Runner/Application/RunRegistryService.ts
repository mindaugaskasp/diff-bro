import { outputBatch } from './outputBatch'
import type { RunControl, Spawning } from './Ports/ProgramRunner'

export interface Beginning extends Spawning {
  // The window that asked, and the tab it asked from.
  readonly owner: number | undefined
  readonly key: string
}

interface Going {
  readonly owner: number | undefined
  readonly key: string
  readonly control: RunControl
}

// The runs going. One per tab of a window: starting another stops the one
// still going there.
export class RunRegistryService {
  private readonly going = new Map<string, Going>()

  public constructor(private readonly start: (spawning: Spawning) => RunControl) {}

  public begin({ owner, key, onOutput, onExit, ...spawning }: Beginning): string {
    this.stopWhere((run) => run.key === key && run.owner === owner)
    const runId = globalThis.crypto.randomUUID()
    const batch = outputBatch({ send: onOutput })
    const control = this.start({
      ...spawning,
      onOutput: (chunk) => {
        batch.add(chunk)
      },
      onExit: (exit) => {
        batch.flush()
        this.going.delete(runId)
        onExit(exit)
      }
    })
    this.going.set(runId, { owner, key, control })
    return runId
  }

  public stop(runId: string): void {
    this.going.get(runId)?.control.stop()
  }

  // Only the window that started a run may stop it.
  public stopIfOwner(runId: string, owner: number): void {
    if (this.going.get(runId)?.owner === owner) this.stop(runId)
  }

  public stopAll(): void {
    this.stopWhere(() => true)
  }

  public stopOwnedBy(owner: number): void {
    this.stopWhere((run) => run.owner === owner)
  }

  private stopWhere(isMatch: (run: Going) => boolean): void {
    for (const run of this.going.values()) if (isMatch(run)) run.control.stop()
  }
}
