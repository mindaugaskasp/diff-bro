import { DomainError } from '../../../../Shared/Kernel/DomainError'

type Unsafe = 'revision' | 'path' | 'stage' | 'ref'

// Something that would have gone into a git vector and may not: a revision
// that could read as an option, a path that leaves the repository, a stage or
// a ref the app did not choose.
export class UnsafeGitArgumentError extends DomainError {
  public readonly code: string

  public constructor(unsafe: Unsafe) {
    super(`unsafe-${unsafe}`)
    this.code = `unsafe-${unsafe}`
  }
}
