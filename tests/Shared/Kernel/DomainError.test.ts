import { describe, expect, it } from 'vitest'
import { DomainError } from '../../../src/Shared/Kernel/DomainError'

class EntryLockedError extends DomainError {
  public readonly code = 'entry-locked'
}

describe('DomainError', () => {
  it('is an Error that names its own subclass', () => {
    const failure = new EntryLockedError('The entry is locked')
    expect(failure).toBeInstanceOf(Error)
    expect(failure).toBeInstanceOf(DomainError)
    expect(failure.name).toBe('EntryLockedError')
    expect(failure.message).toBe('The entry is locked')
  })

  it('carries the code its subclass declares', () => {
    expect(new EntryLockedError('locked').code).toBe('entry-locked')
  })
})
