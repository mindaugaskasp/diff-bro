import { describe, expect, it } from 'vitest'
import { TextCryptError } from '../../../../../src/Modules/TextTools/Domain/TextCrypt/TextCryptError'
import { TEXT_CRYPT_ERROR_KEYS } from '../../../../../src/Modules/TextTools/Domain/TextCrypt/textCryptErrorKeys'
import { DomainError } from '../../../../../src/Shared/Kernel/DomainError'
import { createTranslator } from '../../../../../src/Shared/I18n/createTranslator'

describe('TextCryptError', () => {
  it('is a domain error that carries its code', () => {
    const refusal = new TextCryptError('wrong-passphrase')
    expect(refusal).toBeInstanceOf(DomainError)
    expect(refusal.code).toBe('wrong-passphrase')
    expect(refusal.name).toBe('TextCryptError')
    expect(refusal.message).toBe('wrong-passphrase')
  })

  it('has a catalogue message for every code', () => {
    const translate = createTranslator('en')
    expect(Object.keys(TEXT_CRYPT_ERROR_KEYS)).toEqual([
      'invalid-blob',
      'wrong-passphrase',
      'bad-key',
      'bad-iv',
      'bad-ciphertext',
      'decrypt-failed'
    ])
    for (const key of Object.values(TEXT_CRYPT_ERROR_KEYS)) expect(translate(key)).not.toBe(key)
  })

  it('says what the release said, word for word', () => {
    const translate = createTranslator('en')
    expect(translate(TEXT_CRYPT_ERROR_KEYS['invalid-blob'])).toBe('Not a valid encrypted blob.')
    expect(translate(TEXT_CRYPT_ERROR_KEYS['wrong-passphrase'])).toBe(
      'Wrong passphrase, or the data is corrupted.'
    )
    expect(translate(TEXT_CRYPT_ERROR_KEYS['bad-key'])).toBe(
      'Key must be 32 bytes (64 hex digits or base64) for AES-256.'
    )
    expect(translate(TEXT_CRYPT_ERROR_KEYS['bad-iv'])).toBe(
      'IV must be 16 bytes (32 hex digits or base64).'
    )
    expect(translate(TEXT_CRYPT_ERROR_KEYS['bad-ciphertext'])).toBe(
      'Ciphertext must be whole 16-byte blocks (hex or base64).'
    )
    expect(translate(TEXT_CRYPT_ERROR_KEYS['decrypt-failed'])).toBe(
      'Decryption failed — wrong key or IV, or the data is corrupted.'
    )
  })
})
