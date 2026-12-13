import { type SyncRoute, syncRoute } from '../../../Shared/Ipc/syncRoute'
import { ok } from '../../../Shared/Kernel/ok'
import type { AppMenuPorts } from '../Application/AppMenuPorts'
import { appVersionChannel } from '../Contract/AppVersionChannel'

export function appMenuSyncRoutes(ports: AppMenuPorts): SyncRoute[] {
  return [syncRoute(appVersionChannel, () => ok(ports.version()))]
}
