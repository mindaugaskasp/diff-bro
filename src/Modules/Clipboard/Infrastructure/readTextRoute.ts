import { type Route, route } from '../../../Shared/Ipc/route'
import { ok } from '../../../Shared/Kernel/ok'
import type { Pasteboard } from '../Application/Ports/Pasteboard'
import { readTextChannel } from '../Contract/ReadTextChannel'
import { COPY_LIMITS } from '../Domain/copyLimits'

// What another program put on the clipboard is cut to the cap, never refused.
export function readTextRoute(pasteboard: Pasteboard): Route {
  return route(readTextChannel, async () =>
    ok((await pasteboard.text()).slice(0, COPY_LIMITS.textBytes))
  )
}
