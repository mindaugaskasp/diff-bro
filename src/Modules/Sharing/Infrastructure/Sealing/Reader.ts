export interface Reader {
  readonly priv: { readonly box: string }
  readonly pub: { readonly fingerprint: string }
}
