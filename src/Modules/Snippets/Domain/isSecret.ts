// Whether an entry's contents must never be drawn. This is masking and not
// a second lock: every snippet is already sealed at rest.
export function isSecret(entry: { readonly ['secret']?: unknown } | null | undefined): boolean {
  return entry?.secret === true
}
