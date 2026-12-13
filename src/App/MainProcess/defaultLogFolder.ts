import { app } from 'electron'
import { join } from 'node:path'

// Electron's own logs folder, or one under the profile where it names none.
export function defaultLogFolder(): string {
  try {
    return app.getPath('logs')
  } catch {
    return join(app.getPath('userData'), 'logs')
  }
}
