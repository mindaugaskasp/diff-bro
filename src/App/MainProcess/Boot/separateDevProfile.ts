import { app } from 'electron'
import { join } from 'node:path'
import { DEV_URL } from '../Window/devUrl'
import { DEV_PROFILE_NAME } from './devProfileName'

// Own profile, or the single-instance lock hands a dev run to the installed app.
export function separateDevProfile(): void {
  if (!DEV_URL || app.commandLine.hasSwitch('user-data-dir')) return
  app.setPath('userData', join(app.getPath('appData'), DEV_PROFILE_NAME))
}
