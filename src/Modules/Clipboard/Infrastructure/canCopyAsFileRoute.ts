import { type Route, route } from '../../../Shared/Ipc/route'
import { ok } from '../../../Shared/Kernel/ok'
import type { FileCopyService } from '../Application/FileCopyService'
import { canCopyAsFileChannel } from '../Contract/CanCopyAsFileChannel'

export function canCopyAsFileRoute(service: FileCopyService): Route {
  return route(canCopyAsFileChannel, () => ok(service.canCopy()))
}
