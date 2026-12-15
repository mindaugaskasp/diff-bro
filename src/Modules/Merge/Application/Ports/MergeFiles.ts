import type { WorkingCopy } from '../../Domain/ConflictEntry/WorkingCopy'

// The files a merge touches. Their paths are computed in main: from the
// launch git made, or from a repository root and a path git named in it.
export interface MergeFiles {
  // Sized before it is read, so the ceiling bounds what reaches memory.
  copyAt(path: string): WorkingCopy
  // Throws when the file cannot be written.
  keepText(path: string, text: string): void
  keepBytes(path: string, bytes: Uint8Array): void
  // Whether the launcher's sentinel could be left.
  isVerdictLeft(path: string, verdict: string): boolean
  folderOf(path: string): string
  nameOf(path: string): string
  inFolder(folder: string, rel: string): string
  // From a folder to a file inside it, posix, with both ends made real first.
  relativeTo(folder: string, file: string): string
}
