import { describe, expect, it } from 'vitest'
import { TrustStoreUnreadableError } from '../../../../../src/Modules/Sharing/Domain/Trust/TrustStoreUnreadableError'
import { DomainError } from '../../../../../src/Shared/Kernel/DomainError'

describe('TrustStoreUnreadableError', () => {
  it('crosses a channel as its code', () => {
    const fault = new TrustStoreUnreadableError()
    expect(fault).toBeInstanceOf(DomainError)
    expect([fault.code, fault.name]).toEqual([
      'trust-store-unreadable',
      'TrustStoreUnreadableError'
    ])
  })
})
