import type { TrayPorts } from '../../../Modules/Tray/index'
import { hasTray } from './hasTray'
import { isStartingAtLogin } from './isStartingAtLogin'
import { setStartAtLogin } from './setStartAtLogin'

export function trayPortsOf(): TrayPorts {
  return {
    hasTray: () => hasTray(process.platform),
    isStartingAtLogin,
    setStartAtLogin
  }
}
