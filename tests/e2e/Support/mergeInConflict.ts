import type { Git } from './gitIn.ts'

export type Side = 'base' | 'theirs' | 'ours'

// Commits base on main, theirs on `feature`, ours on main, then merges into a conflict.
export function mergeInConflict(git: Git, writeSide: (side: Side) => void): void {
  writeSide('base')
  git('add', '.')
  git('commit', '-qm', 'base')
  git('checkout', '-qb', 'feature')
  writeSide('theirs')
  git('commit', '-qam', 'theirs')
  git('checkout', '-q', 'main')
  writeSide('ours')
  git('commit', '-qam', 'ours')
  try {
    git('merge', 'feature')
  } catch {
    // Expected: the conflict is what the caller tests.
  }
}
