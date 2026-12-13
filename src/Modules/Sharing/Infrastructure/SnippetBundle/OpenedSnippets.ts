// The bundle and who signed it, by a key this machine trusts or null; or why
// the file was refused.
export type OpenedSnippets =
  | { readonly ok: true; readonly bundle: unknown; readonly signer: string | null }
  | { readonly ok?: never; readonly error: string }
