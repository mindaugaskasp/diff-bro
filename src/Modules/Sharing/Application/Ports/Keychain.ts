// The OS keychain, as far as wrapping one short text goes.
export interface Keychain {
  isAvailable(): boolean
  wrap(text: string): Uint8Array
  // Throws for what it did not wrap, or while it is locked.
  unwrap(wrapped: Uint8Array): string
}
