import { fileNameOf } from '../../../../Shared/Kernel/fileNameOf'
import { LOCKFILE_KINDS, type LockfileKind } from './lockfileKinds'

// Whether a file is a lockfile this module reads, by its name alone,
// whatever folder or case it is in.
export function lockfileKind(fileName: unknown): LockfileKind | null {
  const name = typeof fileName === 'string' ? fileName : ''
  const last = fileNameOf(name).toLowerCase()
  return LOCKFILE_KINDS.find((kind) => kind.name === last) ?? null
}
