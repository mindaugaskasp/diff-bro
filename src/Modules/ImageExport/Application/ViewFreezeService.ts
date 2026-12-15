import { err } from '../../../Shared/Kernel/err'
import { ok } from '../../../Shared/Kernel/ok'
import type { Result } from '../../../Shared/Kernel/Result'
import type { CapturePorts } from './Ports/CapturePorts'

// The window held still while the camera walks a view taller than it.
export class ViewFreezeService {
  public constructor(private readonly ports: Pick<CapturePorts, 'pageOf'>) {}

  public async freeze(caller: unknown): Promise<Result<null, 'no-window'>> {
    const page = this.ports.pageOf(caller)
    if (!page) return err('no-window')
    await page.freeze()
    return ok(null)
  }

  public thaw(caller: unknown): Result<null, 'no-window'> {
    const page = this.ports.pageOf(caller)
    if (!page) return err('no-window')
    page.thaw()
    return ok(null)
  }
}
