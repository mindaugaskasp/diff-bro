import { HARDENING } from './hardening'
import { repositoryPath } from './repositoryPath'
import { UnsafeGitArgumentError } from './UnsafeGitArgumentError'

const STAGES: readonly unknown[] = [1, 2, 3]

// One stage of a conflicted file, read from the index: 1 the ancestor, 2
// ours, 3 theirs. The stage is one of three integers the app chooses.
export function stageVector(stage: unknown, path: unknown): string[] {
  if (!STAGES.includes(stage)) throw new UnsafeGitArgumentError('stage')
  const inside = repositoryPath(path)
  if (inside === null) throw new UnsafeGitArgumentError('path')
  return [...HARDENING, 'show', '--end-of-options', `:${String(stage)}:${inside}`]
}
