import { DomainError } from '../../../../Shared/Kernel/DomainError'

// A key's name that may not be used: empty, too long, or another key's.
export class KeyNameError extends DomainError {
  public readonly code: string

  public constructor(problem: 'empty' | 'too-long' | 'taken') {
    super(`name-${problem}`)
    this.code = `name-${problem}`
  }
}
