import { type Route, route } from '../../../Shared/Ipc/route'
import { removeShimChannel } from '../Contract/RemoveShimChannel'
import type { ShimGateway } from './ShimGateway'

export function removeShimRoute(shim: ShimGateway): Route {
  return route(removeShimChannel, () => shim.remove())
}
