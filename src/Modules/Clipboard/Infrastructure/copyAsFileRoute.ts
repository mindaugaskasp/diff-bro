import { type Route, route } from '../../../Shared/Ipc/route'
import { ok } from '../../../Shared/Kernel/ok'
import type { FileCopyService } from '../Application/FileCopyService'
import { copyAsFileChannel } from '../Contract/CopyAsFileChannel'

// The stage holds the size cap, on the bytes it is about to write.
export function copyAsFileRoute(service: FileCopyService): Route {
  return route(copyAsFileChannel, async ({ name, content }) => {
    const bytes = typeof content === 'string' ? Buffer.from(content, 'utf8') : content
    const copied = await service.copyBytes(name, bytes)
    return copied.ok ? ok({ name: copied.value }) : copied
  })
}
