import { DomainError } from '../../../../Shared/Kernel/DomainError'

// The identity key could not be loaded: a locked keychain, a file that will
// not read. Never the same as having none.
export class IdentityUnavailableError extends DomainError {
  public readonly code = 'identity-unavailable'

  public constructor() {
    super('identity unavailable')
  }
}
