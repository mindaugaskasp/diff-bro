import { HARDENING } from './hardening'
import { isSafeRevision } from '../Revision/isSafeRevision'
import { UnsafeGitArgumentError } from './UnsafeGitArgumentError'

// Resolves a revision to the commit it names, or fails.
export function resolveRevisionVector(revision: unknown): string[] {
  if (!isSafeRevision(revision)) throw new UnsafeGitArgumentError('revision')
  return [...HARDENING, 'rev-parse', '--verify', '--end-of-options', `${revision}^{commit}`]
}
