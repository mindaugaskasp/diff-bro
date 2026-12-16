// What the worker is lent: Electron's keychain and the app's own crypto, so these modules import neither.

export type ProfileFile = (name: string) => string

export interface Keychain {
  isEncryptionAvailable: () => boolean
  encryptString: (plainText: string) => Buffer
  decryptString: (encrypted: Buffer) => string
}

export interface SeedKeys {
  readonly priv: { readonly sign: string; readonly box: string }
  readonly pub: { readonly sign: string; readonly box: string; readonly fingerprint: string }
}

interface Signer {
  readonly priv: { readonly sign: string }
  readonly fingerprint: string
}

export interface SealingPort {
  readonly newIdentityKeys: () => SeedKeys
  readonly fingerprintOf: (signPem: string, boxPem: string) => string
  readonly sealEntry: (
    entry: unknown,
    sender: Signer,
    recipients: unknown
  ) => { readonly ciphertext: string }
  readonly shareFilename: (file: { readonly ciphertext?: unknown }) => string
}

export interface SealedBox {
  readonly iv: string
  readonly ['data']: string
}

export interface CryptPort {
  readonly sealText: (key: Uint8Array, plaintext: string, bound: string) => SealedBox
  readonly openText: (key: Uint8Array, box: Partial<SealedBox>, bound: string) => string | null
}
