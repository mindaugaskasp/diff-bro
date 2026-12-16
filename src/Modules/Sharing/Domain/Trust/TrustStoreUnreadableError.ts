import { DomainError } from '../../../../Shared/Kernel/DomainError'

// trusted-keys.json is there but is no list: writing would replace every key
// it may still hold.
export class TrustStoreUnreadableError extends DomainError {
  public readonly code = 'trust-store-unreadable'

  public constructor() {
    super('trust store unreadable')
  }
}
