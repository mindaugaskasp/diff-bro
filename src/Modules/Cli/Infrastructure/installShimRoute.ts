import { type Route, route } from '../../../Shared/Ipc/route'
import { ok } from '../../../Shared/Kernel/ok'
import { installShimChannel } from '../Contract/InstallShimChannel'
import type { ShimGateway } from './ShimGateway'

// A compromised renderer must not be able to install persistence silently, so
// the question is asked here, in main, before anything is written.
export function installShimRoute(shim: ShimGateway, isConfirmed: () => Promise<boolean>): Route {
  return route(installShimChannel, async () => {
    if (!(await isConfirmed())) return ok('canceled')
    const installed = shim.install()
    return installed.ok ? ok('installed') : installed
  })
}
