export type StoreName = 'vault' | 'snippets'

// The two store files a backup copies and a restore writes back.
export interface StoreFiles {
  // Null when the file is missing or is not JSON.
  storeOf(name: StoreName): unknown
  // Throws when the file cannot be written.
  replace(name: StoreName, store: unknown): void
}
