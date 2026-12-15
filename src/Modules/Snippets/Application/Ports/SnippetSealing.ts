// What opening a snippet file comes to: the bundle and who signed it, by a
// trusted key's fingerprint or null for a stranger; or why it did not open.
export type OpenedBundle =
  { readonly bundle: unknown; readonly signer: string | null } | { readonly error: string }

// Sealing under a passphrase, signed with this machine's identity. The
// crypto is the Sharing module's; it is lent here.
export interface SnippetSealing {
  // Asked before any dialog: a locked keychain should say so, not make the
  // person choose a path for a file that can never be written.
  readonly isSignerReady: () => Promise<boolean>
  readonly seal: (bundle: object, passphrase: string) => Promise<unknown>
  readonly open: (file: unknown, passphrase: string) => Promise<OpenedBundle>
}
