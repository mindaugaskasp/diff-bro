import { readFileSync, realpathSync, statSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, relative, sep } from 'node:path'
import type { MergeFiles } from '../Application/Ports/MergeFiles'
import { MAX_MERGE_BYTES } from '../Domain/ConflictEntry/maxMergeBytes'
import type { WorkingCopy } from '../Domain/ConflictEntry/WorkingCopy'

// On macOS a repository under /var is reported by git as /private/var, and a
// relative path between the two forms is full of `..`.
function realPath(path: string): string {
  try {
    return realpathSync(path)
  } catch {
    return path
  }
}

function copyAt(path: string): WorkingCopy {
  try {
    const { size } = statSync(path)
    return { size, bytes: size > MAX_MERGE_BYTES ? null : readFileSync(path) }
  } catch {
    return { size: 0, bytes: null }
  }
}

function isVerdictLeft(path: string, verdict: string): boolean {
  try {
    writeFileSync(path, verdict, 'utf8')
    return true
  } catch {
    return false
  }
}

// The working copies a merge reads and writes, on disk.
export const mergeFiles: MergeFiles = {
  copyAt,
  isVerdictLeft,
  keepText: (path, text): void => {
    writeFileSync(path, text, 'utf8')
  },
  keepBytes: (path, bytes): void => {
    writeFileSync(path, bytes)
  },
  folderOf: (path) => dirname(path),
  nameOf: (path) => basename(path),
  inFolder: (folder, rel) => join(folder, rel),
  relativeTo: (folder, file) => relative(realPath(folder), realPath(file)).split(sep).join('/')
}
