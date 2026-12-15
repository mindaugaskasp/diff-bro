import type { Result } from '../../../Shared/Kernel/Result'
import { err } from '../../../Shared/Kernel/err'
import { faultMessage } from '../../../Shared/Kernel/faultMessage'
import { ok } from '../../../Shared/Kernel/ok'
import { doneSentinel } from '../Domain/GitTool/doneSentinel'
import type { MergeFiles } from './Ports/MergeFiles'

type Verdict = 'written' | 'cancelled'

// The one place this app writes a file it did not make: the path git handed
// it. Main holds that path from the launch and a window sends only text, so
// there is no argument through which it could name a file.
export class MergeLaunchService {
  private merged: string | null = null

  public constructor(private readonly files: MergeFiles) {}

  // Remembered from the launch, never from a message.
  public begin(merged: string): void {
    this.merged = merged
  }

  public pending(): string | null {
    return this.merged
  }

  public end(): void {
    this.merged = null
  }

  // Releases the launcher waiting on a file. A sentinel that cannot be left
  // is not fatal: the launcher times out by itself.
  public release(merged: string, verdict: Verdict): void {
    this.files.isVerdictLeft(doneSentinel(merged), verdict)
  }

  // The reader declined. The launch is spent, so an abandoned one does not
  // leave a path armed for the life of the process, and git stops waiting.
  public cancel(): Result<null, 'no-merge'> {
    const merged = this.merged
    if (merged === null) return err('no-merge')
    this.merged = null
    this.release(merged, 'cancelled')
    return ok(null)
  }

  // Writes the resolved text to the path this launch was given.
  public write(text: unknown): Result<{ path: string }, string> {
    const merged = this.merged
    if (merged === null) return err('no-merge')
    if (typeof text !== 'string') return err('not-text')
    try {
      this.files.keepText(merged, text)
    } catch (fault) {
      return err(faultMessage(fault))
    }
    this.merged = null
    this.release(merged, 'written')
    return ok({ path: merged })
  }
}
