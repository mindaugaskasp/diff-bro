import { HARDENING } from './hardening'
import { UnsafeGitArgumentError } from './UnsafeGitArgumentError'

// The two refs a merge under way puts on disk: literals the app chooses.
const MERGE_REFS: readonly unknown[] = ['HEAD', 'MERGE_HEAD']

// The branch a ref names, so a pane can say whose side it is.
export function branchNameVector(ref: unknown): string[] {
  if (typeof ref !== 'string' || !MERGE_REFS.includes(ref)) throw new UnsafeGitArgumentError('ref')
  const naming = ['name-rev', '--name-only', '--refs=refs/heads/*', '--no-undefined']
  return [...HARDENING, ...naming, '--end-of-options', ref]
}
