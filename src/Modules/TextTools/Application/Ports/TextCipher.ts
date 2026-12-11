export interface SealedText {
  readonly iv: Uint8Array
  readonly ciphertext: Uint8Array
  readonly tag: Uint8Array
}

export interface CbcInput {
  readonly key: Uint8Array
  readonly iv: Uint8Array
  readonly ciphertext: Uint8Array
}

export interface TextCipher {
  freshSalt(): Uint8Array
  // AES-256-GCM under a fresh IV.
  seal(key: Uint8Array, plaintext: string): SealedText
  // Throws when the tag does not authenticate what it is given.
  open(key: Uint8Array, sealed: SealedText): string
  // AES-256-CBC, decrypt only: it is unauthenticated, so nothing is ever sealed
  // with it. Throws on padding that does not come out right.
  openUnauthenticated(input: CbcInput): string
}
