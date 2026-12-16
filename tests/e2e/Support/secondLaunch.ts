import { createRequire } from 'node:module'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { workerEnv } from './workerEnv.ts'

export const MAIN_ENTRY = join(
  fileURLToPath(new URL('../../..', import.meta.url)),
  'build',
  'main',
  'index.js'
)

// The package exports the real binary path, nested inside Electron.app on macOS.
function electronBinary(): string {
  const found: unknown = createRequire(import.meta.url)('electron')
  if (typeof found !== 'string') throw new Error('the electron package gave no binary path')
  return found
}

export const ELECTRON_BINARY = electronBinary()

// The worker's DISPLAY above all: without it a spawned CLI has no X server on CI.
// ELECTRON_RUN_AS_NODE is dropped, not set to undefined: "undefined" reads as truthy.
export function launchEnv(profileDir: string): Record<string, string> {
  return Object.fromEntries(
    Object.entries(workerEnv(profileDir)).filter(([key]) => key !== 'ELECTRON_RUN_AS_NODE')
  )
}
