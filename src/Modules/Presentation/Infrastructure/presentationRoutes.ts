import { type Route, route } from '../../../Shared/Ipc/route'
import { ok } from '../../../Shared/Kernel/ok'
import type { PresentationPorts } from '../Application/PresentationPorts'
import { fullScreenChannel } from '../Contract/FullScreenChannel'

export function presentationRoutes(ports: PresentationPorts): Route[] {
  return [
    route(fullScreenChannel, (wanted, caller) => {
      ports.setFullScreen(caller, wanted)
      return ok(ports.isFullScreen(caller))
    })
  ]
}
