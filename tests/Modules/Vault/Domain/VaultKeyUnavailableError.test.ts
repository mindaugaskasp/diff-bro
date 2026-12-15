import { describe, expect, it } from 'vitest'
import { VaultKeyUnavailableError } from '../../../../src/Modules/Vault/Domain/VaultKeyUnavailableError'
import { DomainError } from '../../../../src/Shared/Kernel/DomainError'

describe('VaultKeyUnavailableError', () => {
  it('is a domain error whose code and message a channel can answer with', () => {
    const fault = new VaultKeyUnavailableError()
    expect(fault).toBeInstanceOf(DomainError)
    expect(fault.code).toBe('vault-key-unavailable')
    expect(fault.message).toBe('vault-key-unavailable')
    expect(fault.name).toBe('VaultKeyUnavailableError')
  })
})
