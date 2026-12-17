import { isPassphraseTooShort } from './isPassphraseTooShort'

export type PassphraseChoiceIssue = 'mismatch' | 'too-short'

export interface TypedPassphrases {
  readonly passphrase: string
  readonly repeated: string
}

export function passphraseChoiceIssue(typed: TypedPassphrases): PassphraseChoiceIssue | null {
  if (typed.passphrase !== typed.repeated) return 'mismatch'
  return isPassphraseTooShort(typed.passphrase) ? 'too-short' : null
}
