// The two public halves of an identity, as PEM.
export interface PublicKey {
  readonly sign: string
  readonly box: string
}
