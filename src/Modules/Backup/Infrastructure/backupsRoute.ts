import { type Route, route } from '../../../Shared/Ipc/route'
import { ok } from '../../../Shared/Kernel/ok'
import type { RollingBackupService } from '../Application/RollingBackupService'
import { backupsChannel } from '../Contract/BackupsChannel'

export function backupsRoute(service: RollingBackupService): Route {
  return route(backupsChannel, () => ok(service.backups()))
}
