import type { Result } from '../../../Shared/Kernel/Result'
import { err } from '../../../Shared/Kernel/err'
import { ok } from '../../../Shared/Kernel/ok'
import type { FileDesk } from './Ports/FileDesk'
import type { FileStore } from './Ports/FileStore'

export interface ExportAsked {
  readonly text?: unknown
  readonly name?: unknown
  readonly format?: unknown
}

// The one place the app writes text a window supplied, so there is a single
// write to audit. A window names a format and a display name, never a path
// or an extension, and writing makes nothing readable.
export class ExportService {
  public constructor(
    private readonly files: FileStore,
    private readonly desk: FileDesk
  ) {}

  public async exportFile(
    asked: ExportAsked,
    caller: unknown
  ): Promise<Result<{ path: string }, 'bad-args' | 'cancelled' | 'not-written'>> {
    const target = this.desk.exportTarget(asked.format, asked.name)
    if (typeof asked.text !== 'string' || target === null) return err('bad-args')
    const path = await this.desk.saveFile(target, caller)
    if (path === null) return err('cancelled')
    // A folder the person cannot write to is theirs to fix, not a fault to report.
    const isKept = await this.files.keepText(path, asked.text).then(
      () => true,
      () => false
    )
    return isKept ? ok({ path }) : err('not-written')
  }
}
