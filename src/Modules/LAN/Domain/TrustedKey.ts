// Someone the user trusts, as Sharing keeps them.
export interface TrustedKey {
  readonly fingerprint: string
  readonly label: string
  readonly sign?: string | undefined
  readonly box?: string | undefined
  readonly addedAt?: number | string | undefined
}
