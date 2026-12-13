// Several tags can be picked at once, and picking two means either. A tag is
// a path, so a scope also takes in everything nested under it.
export function hasMatchingTag(
  entryTags: readonly string[] | undefined,
  active: readonly string[] | undefined
): boolean {
  if (active === undefined || active.length === 0) return true
  const tags = entryTags ?? []
  return active.some((scope) => tags.some((tag) => tag === scope || tag.startsWith(`${scope}/`)))
}
