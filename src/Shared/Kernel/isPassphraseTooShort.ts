import { MIN_PASSPHRASE_LENGTH } from './minPassphraseLength'

export function isPassphraseTooShort(passphrase: string | null | undefined): boolean {
  return (passphrase ?? '').length < MIN_PASSPHRASE_LENGTH
}
