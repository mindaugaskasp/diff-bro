import { type Route, route } from '../../../Shared/Ipc/route'
import { ok } from '../../../Shared/Kernel/ok'
import { shimStatusChannel } from '../Contract/ShimStatusChannel'
import type { ShimGateway } from './ShimGateway'

export function shimStatusRoute(shim: ShimGateway): Route {
  return route(shimStatusChannel, () => ok(shim.status()))
}
