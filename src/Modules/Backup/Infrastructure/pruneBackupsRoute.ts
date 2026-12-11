import { type Route, route } from '../../../Shared/Ipc/route'
import { ok } from '../../../Shared/Kernel/ok'
import type { RollingBackupService } from '../Application/RollingBackupService'
import { pruneBackupsChannel } from '../Contract/PruneBackupsChannel'

export function pruneBackupsRoute(service: RollingBackupService): Route {
  return route(pruneBackupsChannel, ({ days }) => ok(service.pruneOlderThan(days, Date.now())))
}
