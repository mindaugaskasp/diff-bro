import { DomainError } from '../../../Shared/Kernel/DomainError'

// The key itself could not be had: a locked keychain, a file that will not
// read. Never the same as a missing key: making a new one would strand every
// saved diff and snippet.
export class VaultKeyUnavailableError extends DomainError {
  public readonly code = 'vault-key-unavailable'

  public constructor() {
    super('vault-key-unavailable')
  }
}
