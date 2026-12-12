// The scrypt cost as an envelope records it, under scrypt's own names.
export type ScryptCost = Readonly<Record<'N' | 'r' | 'p', number>>
