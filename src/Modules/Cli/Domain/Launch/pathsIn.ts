// An empty word is not a path: resolving it would silently mean the cwd.
export function pathsIn(words: readonly string[]): string[] {
  return words.filter((word) => word.trim() !== '')
}
