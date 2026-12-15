import { app } from 'electron'
import { err } from '../../../Shared/Kernel/err'
import { ok } from '../../../Shared/Kernel/ok'
import type { Result } from '../../../Shared/Kernel/Result'
import { hasTray } from './hasTray'
import { isStartingAtLogin } from './isStartingAtLogin'
import { loginItemSettings } from './loginItemSettings'

// Windows' "start when I sign in": a machine-level change, so it is off
// unless asked for. The login item names main's own executable.
export function setStartAtLogin(isOn: boolean): Result<boolean, 'unsupported'> {
  if (!hasTray(process.platform)) return err('unsupported')
  app.setLoginItemSettings(loginItemSettings(isOn))
  return ok(isStartingAtLogin())
}
