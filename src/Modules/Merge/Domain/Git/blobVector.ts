import { HARDENING } from './hardening'
import { isSafeRevision } from '../Revision/isSafeRevision'
import { repositoryPath } from './repositoryPath'
import { UnsafeGitArgumentError } from './UnsafeGitArgumentError'

// One file as it stood at a revision.
export function blobVector(revision: unknown, path: unknown): string[] {
  const inside = repositoryPath(path)
  if (inside === null) throw new UnsafeGitArgumentError('path')
  if (!isSafeRevision(revision)) throw new UnsafeGitArgumentError('revision')
  return [...HARDENING, 'show', '--end-of-options', `${revision}:${inside}`]
}
