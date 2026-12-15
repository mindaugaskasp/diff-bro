// A file's content, or why there is none. Absent is its own answer: only an
// identity that is truly not there may be made.
export type Kept<TContent> = { readonly content: TContent } | 'absent' | 'unreadable'

// The private half, the public half, and the keys rotated away from.
export interface IdentityFiles {
  privateBytes(): Promise<Kept<Uint8Array>>
  publicText(): Promise<Kept<string>>
  keep(privateBytes: Uint8Array, publicText: string): Promise<void>
  retiredBytes(): Promise<Uint8Array | null>
  keepRetired(bytes: Uint8Array): Promise<void>
  removeRetired(): Promise<void>
}
