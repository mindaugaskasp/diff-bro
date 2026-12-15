export type CardSize =
  | { readonly kind: 'bare' }
  | { readonly kind: 'fit'; readonly rows: number }
  | { readonly kind: 'full' }
