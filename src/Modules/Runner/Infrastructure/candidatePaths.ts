import { posix, win32 } from 'node:path'
import type { Language } from '../Domain/Language/Language'
import type { Files } from './Files'
import type { Machine } from './Machine'
import { searchFolders } from './searchFolders'

const POSIX_NAMES: Readonly<Record<Language, string[]>> = {
  php: ['php'],
  python: ['python3'],
  curl: ['curl']
}

const WINDOWS_NAMES: Readonly<Record<Language, string[]>> = {
  php: ['php.exe'],
  python: ['python.exe', 'py.exe'],
  curl: ['curl.exe']
}

// One `*` segment at most, matched as a prefix: `Python3*`, `Versions/*`.
function expandedFolder(folder: string, paths: typeof posix, names: Files['names']): string[] {
  const segments = folder.split(paths.sep)
  const pattern = segments.find((segment) => segment.endsWith('*'))
  if (pattern === undefined) return [folder]
  const starred = segments.indexOf(pattern)
  const parent = segments.slice(0, starred).join(paths.sep) || paths.sep
  const prefix = pattern.slice(0, -1)
  return names(parent)
    .filter((name) => name.startsWith(prefix))
    .toSorted()
    .map((name) => paths.join(parent, name, ...segments.slice(starred + 1)))
}

// Every path a program could be at, each once, with no shell asked.
export function candidatePaths(machine: Machine, names: Files['names']): string[] {
  const isWindows = machine.platform === 'win32'
  const paths = isWindows ? win32 : posix
  const programs = (isWindows ? WINDOWS_NAMES : POSIX_NAMES)[machine.language]
  const folders = searchFolders(machine).flatMap((folder) => expandedFolder(folder, paths, names))
  return [...new Set(folders.flatMap((folder) => programs.map((name) => paths.join(folder, name))))]
}
