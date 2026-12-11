import type { TextCryptErrorCode } from './TextCryptError'

// The catalogue key of what the dialog says for each refusal.
export const TEXT_CRYPT_ERROR_KEYS: Readonly<Record<TextCryptErrorCode, string>> = {
  'invalid-blob': 'textCrypt.invalidBlob',
  'wrong-passphrase': 'textCrypt.wrongPassphrase',
  'bad-key': 'textCrypt.badKey',
  'bad-iv': 'textCrypt.badIv',
  'bad-ciphertext': 'textCrypt.badCiphertext',
  'decrypt-failed': 'textCrypt.decryptFailed'
}
