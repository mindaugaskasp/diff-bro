import { DomainError } from '../../../../Shared/Kernel/DomainError'

export type TextCryptErrorCode =
  'invalid-blob' | 'wrong-passphrase' | 'bad-key' | 'bad-iv' | 'bad-ciphertext' | 'decrypt-failed'

export class TextCryptError extends DomainError {
  public constructor(public override readonly code: TextCryptErrorCode) {
    super(code)
  }
}
