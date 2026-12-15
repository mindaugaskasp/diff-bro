import { type Route, route } from '../../../Shared/Ipc/route'
import { ok } from '../../../Shared/Kernel/ok'
import type { RunService } from '../Application/RunService'
import { startRunChannel } from '../Contract/StartRunChannel'
import { stopRunChannel } from '../Contract/StopRunChannel'

export function runRoutes(runs: RunService): Route[] {
  return [
    route(startRunChannel, ({ key = '', ...request }, caller) =>
      runs.start({ key, ...request }, caller)
    ),
    route(stopRunChannel, ({ runId }, caller) => {
      runs.stop(runId, caller)
      return ok(null)
    })
  ]
}
