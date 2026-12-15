import { type Route, route } from '../../../Shared/Ipc/route'
import type { RollingBackupService } from '../Application/RollingBackupService'
import { restoreBackupChannel } from '../Contract/RestoreBackupChannel'

export function restoreBackupRoute(service: RollingBackupService): Route {
  return route(restoreBackupChannel, ({ name }) => service.restore(name))
}
