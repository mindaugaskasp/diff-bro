// A tag written `a/b/c` is a section nested three deep.
export function tagPath(tag: string | number): string[] {
  return String(tag)
    .split('/')
    .map((part) => part.trim())
    .filter((part) => part !== '')
}
