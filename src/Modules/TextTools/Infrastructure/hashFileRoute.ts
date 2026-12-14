import { basename } from 'node:path'
import { type Route, route } from '../../../Shared/Ipc/route'
import { err } from '../../../Shared/Kernel/err'
import { faultMessage } from '../../../Shared/Kernel/faultMessage'
import { ok } from '../../../Shared/Kernel/ok'
import type { z } from '../../../Shared/Kernel/z'
import type { DigestsSchema } from '../Contract/DigestsSchema'
import { hashFileChannel } from '../Contract/HashFileChannel'

export interface ChecksumPorts {
  // Shows the picker. Null when it was cancelled.
  readonly pickChecksumFile: () => Promise<string | null>
  readonly fileSize: (path: string) => Promise<number>
  readonly hashFile: (path: string) => Promise<z.input<typeof DigestsSchema>>
}

export function hashFileRoute(ports: ChecksumPorts): Route {
  return route(hashFileChannel, async () => {
    const path = await ports.pickChecksumFile()
    if (path === null) return ok(null)
    try {
      const size = await ports.fileSize(path)
      return ok({ name: basename(path), size, digests: await ports.hashFile(path) })
    } catch (fault) {
      return err(faultMessage(fault))
    }
  })
}
