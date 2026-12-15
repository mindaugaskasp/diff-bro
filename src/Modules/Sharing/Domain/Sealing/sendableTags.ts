// Tags travel inside the sealed diff. The "imported" mark is this machine's
// own: sending it would pile one up on every diff shared on.
export function sendableTags(tags: readonly string[] | null | undefined): string[] {
  return (tags ?? []).filter((tag) => tag !== 'imported')
}
