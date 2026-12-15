import { app } from 'electron'
import { join } from 'node:path'

export function windowStatePath(): string {
  return join(app.getPath('userData'), 'window-state.json')
}
