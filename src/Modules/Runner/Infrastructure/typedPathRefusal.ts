import { posix, win32 } from 'node:path'
import type { PathRefusal } from '../Application/Ports/ProgramFinder'

export interface PathRules {
  readonly platform: string
  readonly isProgram: (path: string) => boolean
  readonly isTrap: (path: string) => boolean
}

// A UNC path would make the OS reach a file server.
function isNetworkPath(path: string): boolean {
  return /^[\\/]{2}/.test(path)
}

// Why a path the user typed is not adopted, or null when it may be.
export function typedPathRefusal(path: string, rules: PathRules): PathRefusal | null {
  const paths = rules.platform === 'win32' ? win32 : posix
  if (!paths.isAbsolute(path) || isNetworkPath(path)) return 'not-absolute'
  return rules.isProgram(path) && !rules.isTrap(path) ? null : 'not-a-program'
}
