// A file that decrypts is still hostile input: the passphrase guards secrecy,
// not honesty. These bound a bundle so one cannot wedge the store.
export const SNIPPET_LIMITS = {
  snippets: 5000,
  tagsPerSnippet: 5,
  totalTags: 500,
  tagBytes: 64,
  colorBytes: 16,
  nameBytes: 512,
  languageBytes: 64,
  contentBytes: 512 * 1024,
  totalContentBytes: 3 * 1024 * 1024
}
