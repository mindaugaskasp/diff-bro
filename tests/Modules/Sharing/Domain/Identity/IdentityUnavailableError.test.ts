import { describe, expect, it } from 'vitest'
import { IdentityUnavailableError } from '../../../../../src/Modules/Sharing/Domain/Identity/IdentityUnavailableError'
import { DomainError } from '../../../../../src/Shared/Kernel/DomainError'

describe('IdentityUnavailableError', () => {
  it('is a domain error whose code a channel can answer with', () => {
    const fault = new IdentityUnavailableError()
    expect(fault).toBeInstanceOf(DomainError)
    expect(fault.code).toBe('identity-unavailable')
    expect(fault.name).toBe('IdentityUnavailableError')
  })
})
