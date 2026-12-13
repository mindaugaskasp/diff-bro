import { app } from 'electron'
import { hasTray } from './hasTray'

// On only when the OS says exactly so.
export function isStartingAtLogin(): boolean {
  if (!hasTray(process.platform)) return false
  const { openAtLogin }: { readonly ['openAtLogin']: unknown } = app.getLoginItemSettings()
  return openAtLogin === true
}
