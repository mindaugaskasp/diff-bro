import { DomainError } from '../../../../Shared/Kernel/DomainError'

// trusted-keys.json is there but is no list: a write would replace every key in it.
export class TrustStoreUnreadableError extends DomainError {
  public readonly code = 'trust-store-unreadable'

  public constructor() {
    super('trust store unreadable')
  }
}
