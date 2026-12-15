import { type Route, route } from '../../../Shared/Ipc/route'
import { err } from '../../../Shared/Kernel/err'
import { ok } from '../../../Shared/Kernel/ok'
import type { ErrorLogPorts } from '../Application/ErrorLogPorts'
import { chooseLogFolderChannel } from '../Contract/ChooseLogFolderChannel'
import { clearLogChannel } from '../Contract/ClearLogChannel'
import { logErrorChannel } from '../Contract/LogErrorChannel'
import { logFolderChannel } from '../Contract/LogFolderChannel'
import { readLogChannel } from '../Contract/ReadLogChannel'
import { resetLogFolderChannel } from '../Contract/ResetLogFolderChannel'
import { revealLogChannel } from '../Contract/RevealLogChannel'

function folderRoutes(ports: ErrorLogPorts): Route[] {
  return [
    route(logFolderChannel, () => ok(ports.folder())),
    route(chooseLogFolderChannel, async (...[, caller]) => {
      const dir = await ports.chooseFolder(caller)
      return dir === null ? err('canceled' as const) : ok({ dir })
    }),
    route(resetLogFolderChannel, () => ok({ dir: ports.resetFolder() }))
  ]
}

// Local only: nothing here sends the log anywhere.
export function errorLogRoutes(ports: ErrorLogPorts): Route[] {
  return [
    route(logErrorChannel, (failure) => {
      ports.append({ ...failure, source: 'renderer' })
      return ok(null)
    }),
    route(readLogChannel, () => ok(ports.currentLog())),
    route(clearLogChannel, () => {
      ports.clear()
      return ok(null)
    }),
    route(revealLogChannel, async () => {
      await ports.reveal()
      return ok(null)
    }),
    ...folderRoutes(ports)
  ]
}
