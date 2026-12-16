import { existsSync, statSync } from 'node:fs'
import { dirname, isAbsolute, relative, resolve } from 'node:path'

// An absolute relative path means the two are on different Windows drives.
function isInside(child: string, parent: string): boolean {
  const between = relative(parent, child)
  return between === '' || (!between.startsWith('..') && !isAbsolute(between))
}

// A UNC or device path makes the OS reach a file server before anything is written.
const isNetworkPath = (path: string): boolean => /^[\\/]{2}/.test(path)

function existingProblem(target: string): string | null {
  if (!existsSync(target)) return null
  return statSync(target).isDirectory()
    ? 'That path is a directory — name the file to write.'
    : 'That file already exists.'
}

function parentProblem(parent: string): string | null {
  if (!existsSync(parent)) return `The folder ${parent} does not exist.`
  return statSync(parent).isDirectory() ? null : `${parent} is not a folder.`
}

// Why `diffbro backup <path>` cannot write there, in words for a terminal; null
// when it can. The path is whatever a shell handed over, so every answer is
// given and none is thrown. Nothing is ever overwritten and no folder is made.
export function checkDestination(target: string, appDirectory: string): string | null {
  if (target.trim() === '') return 'backup needs a path to write to.'
  const absolute = resolve(target)
  if (isNetworkPath(target) || isNetworkPath(absolute)) {
    return 'That is a network path — pick a folder on this computer.'
  }
  if (isInside(absolute, resolve(appDirectory))) {
    return 'That path is inside Diff Bro’s own data directory — pick somewhere else.'
  }
  return existingProblem(absolute) ?? parentProblem(dirname(absolute))
}
