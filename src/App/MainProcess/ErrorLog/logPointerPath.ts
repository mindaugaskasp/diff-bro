import { app } from 'electron'
import { join } from 'node:path'

// Where the log goes when the person moved it; read at startup, so main keeps it.
export function logPointerPath(): string {
  return join(app.getPath('userData'), 'log-location.json')
}
