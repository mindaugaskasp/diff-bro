export interface Exchange {
  readonly holderFp: string
  readonly adderFp: string
  readonly holderNonce: string
  readonly adderNonce: string
}

// The secrets and codes of one pairing: random nonces, a commitment to one,
// and the two codes both screens derive.
export interface Codes {
  readonly newNonce: () => string
  readonly commitmentOf: (nonce: string) => string
  readonly isRevealValid: (commit: unknown, nonce: unknown) => boolean
  readonly pairingCode: (exchange: Exchange) => string
  readonly confirmCode: (code: string) => string
  readonly isCodeMatch: (expected: unknown, typed: unknown) => boolean
}
