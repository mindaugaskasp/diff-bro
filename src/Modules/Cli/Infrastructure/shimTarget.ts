import { posix, win32 } from 'node:path'
import { SHIM_NAME } from '../Domain/Shim/shimName'

export interface Place {
  readonly home: string
  readonly platform: string
  // Windows' per-user application folder, when the environment names one.
  readonly localAppFolder?: string | undefined
}

// The user's own bin directory: no system directory and no admin rights. The
// target platform's separators, never the host's.
export function shimTarget({ home, platform, localAppFolder }: Place): string {
  if (platform !== 'win32') return posix.join(home, '.local', 'bin', SHIM_NAME)
  const hasFolder = localAppFolder !== undefined && localAppFolder !== ''
  const folder = hasFolder ? localAppFolder : win32.join(home, 'AppData', 'Local')
  return win32.join(folder, 'DiffBro', 'bin', `${SHIM_NAME}.cmd`)
}
