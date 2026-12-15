export interface SealedBytes {
  readonly iv: Uint8Array
  readonly tag: Uint8Array
  readonly ciphertext: Uint8Array
}

// AES-256-GCM, with the randomness it needs.
export interface ArchiveCipher {
  freshSalt(): Uint8Array
  seal(key: Uint8Array, plaintext: Uint8Array): SealedBytes
  // Throws when the key is wrong or anything was tampered with.
  open(key: Uint8Array, sealed: SealedBytes): Uint8Array
}
