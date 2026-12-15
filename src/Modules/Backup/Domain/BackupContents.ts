// What a rolling backup holds. The ciphertext is copied verbatim: nothing is
// decrypted and no key is touched, so a backup is exactly as readable as the
// vault it came from.
export interface BackupContents {
  readonly format: 'diffbro-backup/1'
  readonly at: number
  readonly vault: { readonly entries: unknown[] }
  readonly snippets: { readonly tags: unknown; readonly entries: unknown[] }
}
