export interface Trusted {
  readonly label: string
  readonly fingerprint: string
  readonly vouchedBy: string | null
}
