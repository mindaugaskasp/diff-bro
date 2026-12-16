import { createRequire } from 'node:module'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('../../..', import.meta.url))
export const MAIN = join(ROOT, 'build', 'main', 'index.js')

// The app's own Electron: process.execPath here is node, which would run the bundle as a script.
const electronBinary: unknown = createRequire(import.meta.url)('electron')
if (typeof electronBinary !== 'string')
  throw new Error('the electron package did not name a binary')
export const ELECTRON: string = electronBinary
