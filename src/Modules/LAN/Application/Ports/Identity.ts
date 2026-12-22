export interface Identity {
  readonly priv: { readonly sign: string }
  readonly pub: { readonly fingerprint: string }
}
