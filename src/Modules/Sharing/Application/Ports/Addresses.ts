// The rules an address is held to, which are the Mail module's.
export interface Addresses {
  isValid(email: unknown): boolean
  normalizedEmail(email: unknown): string
}
