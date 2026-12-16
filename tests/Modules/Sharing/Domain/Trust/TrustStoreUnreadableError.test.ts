import { describe, expect, it } from 'vitest'
import { TrustStoreUnreadableError } from '../../../../../src/Modules/Sharing/Domain/Trust/TrustStoreUnreadableError'
import { DomainError } from '../../../../../src/Shared/Kernel/DomainError'

describe('TrustStoreUnreadableError', () => {
  it('is a domain error whose code a channel can answer with', () => {
    const fault = new TrustStoreUnreadableError()
    expect(fault).toBeInstanceOf(DomainError)
    expect(fault.code).toBe('trust-store-unreadable')
    expect(fault.name).toBe('TrustStoreUnreadableError')
  })
})
