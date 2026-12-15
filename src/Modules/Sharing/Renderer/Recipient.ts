// A trusted key as a window lists it: never key material.
export interface Recipient {
  readonly fingerprint: string
  readonly label: string
  readonly email: string | null
}
