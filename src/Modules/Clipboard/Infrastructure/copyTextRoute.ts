import { type Route, route } from '../../../Shared/Ipc/route'
import { err } from '../../../Shared/Kernel/err'
import { ok } from '../../../Shared/Kernel/ok'
import type { Pasteboard } from '../Application/Ports/Pasteboard'
import { copyTextChannel } from '../Contract/CopyTextChannel'
import { COPY_LIMITS } from '../Domain/copyLimits'

// Capped in bytes, so an unbounded renderer string never reaches the OS.
export function copyTextRoute(pasteboard: Pasteboard): Route {
  return route(copyTextChannel, async ({ text }) => {
    if (Buffer.byteLength(text, 'utf8') > COPY_LIMITS.textBytes) return err('too-large')
    await pasteboard.putText(text)
    return ok(null)
  })
}
