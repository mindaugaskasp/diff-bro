import { isMac } from './isMac'
import { isWindows } from './isWindows'

export type PlatformId = 'darwin' | 'win32' | 'linux'

function platformIdOf(): PlatformId {
  if (isMac) return 'darwin'
  return isWindows ? 'win32' : 'linux'
}

// In main's vocabulary, so both processes key one table by it.
export const platformId = platformIdOf()
