import { type Route, route } from '../../../Shared/Ipc/route'
import { ok } from '../../../Shared/Kernel/ok'
import type { TrayPorts } from '../Application/TrayPorts'
import { setStartAtLoginChannel } from '../Contract/SetStartAtLoginChannel'
import { startAtLoginChannel } from '../Contract/StartAtLoginChannel'
import { traySupportedChannel } from '../Contract/TraySupportedChannel'

// Booleans only: the close behaviour is read from the settings at the moment
// of the close, so there is no state here to fall out of step.
export function trayRoutes(ports: TrayPorts): Route[] {
  return [
    route(traySupportedChannel, () => ok(ports.hasTray())),
    route(startAtLoginChannel, () => ok(ports.isStartingAtLogin())),
    route(setStartAtLoginChannel, (isOn) => ports.setStartAtLogin(isOn === true))
  ]
}
