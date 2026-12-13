// What each refusal means to a person, as a catalogue key. One table for a
// sealed diff and a sealed snippet file: main answers both with these codes.
const REFUSAL_KEYS = new Map([
  ['not-a-share-file', 'shareErrors.notAShareFile'],
  ['not-for-you', 'shareErrors.notForYou'],
  ['tampered', 'shareErrors.tampered'],
  ['unknown-signer', 'shareErrors.unknownSigner'],
  ['bad-signature', 'shareErrors.badSignature'],
  ['bad-trusted-key', 'shareErrors.badTrustedKey'],
  ['expired', 'shareErrors.expired'],
  ['invalid-ttl', 'shareErrors.invalidTtl'],
  ['unknown-recipient', 'shareErrors.unknownRecipient'],
  ['renamed', 'shareErrors.renamed'],
  ['identity-unavailable', 'shareErrors.identityUnavailable'],
  ['vault-key-unavailable', 'shareErrors.vaultKeyUnavailable'],
  ['not-a-snippet-file', 'shareErrors.notASnippetFile'],
  ['wrong-passphrase', 'shareErrors.wrongPassphrase'],
  ['corrupted', 'shareErrors.corrupted'],
  ['malformed', 'shareErrors.malformed'],
  ['too-large', 'shareErrors.tooLarge']
])

// The fallback stays the caller's: "Sharing failed." and "Import failed." say
// which of the two went wrong, where one line for both would not.
export function refusalKey(code: unknown, fallbackKey = 'shareErrors.fallback'): string {
  return REFUSAL_KEYS.get(String(code)) ?? fallbackKey
}
