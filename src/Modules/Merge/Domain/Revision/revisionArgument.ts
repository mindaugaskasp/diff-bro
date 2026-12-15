import { isSafeRevision } from './isSafeRevision'
import type { Revision } from './Revision'

// A single letter before the colon is a Windows drive, not a revision.
const WINDOWS_DRIVE = /^[A-Za-z]:[\\/]/

// `HEAD~1:src/a.js` as a command-line argument, or null for an ordinary
// path, which is most of them. Only the first colon separates.
export function revisionArgument(argument: unknown): Revision | null {
  if (typeof argument !== 'string' || WINDOWS_DRIVE.test(argument)) return null
  const colon = argument.indexOf(':')
  const [revision, relPath] = [argument.slice(0, colon), argument.slice(colon + 1)]
  const isPair = colon > 0 && relPath !== '' && isSafeRevision(revision)
  return isPair ? { revision, relPath } : null
}
