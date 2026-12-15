import { app } from 'electron'
import { homedir } from 'node:os'

interface LaunchPlace {
  readonly exePath: string
  readonly home: string
  // Unpackaged, the executable is Electron itself, so the app folder has to
  // travel with it or a launcher starts Electron with the verb as its app.
  readonly entryPath: string | null
}

export function launchPlace(): LaunchPlace {
  return {
    exePath: app.getPath('exe'),
    home: homedir(),
    entryPath: app.isPackaged ? null : app.getAppPath()
  }
}
