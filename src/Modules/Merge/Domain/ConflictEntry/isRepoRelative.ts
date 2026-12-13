// A path from git's own output, and nothing that could leave the repository
// or read as an option.
export function isRepoRelative(path: unknown): path is string {
  if (typeof path !== 'string' || path === '') return false
  if (path.startsWith('/') || path.startsWith('-')) return false
  const parts = path.replaceAll('\\', '/').split('/')
  return !parts.includes('..') && !parts.includes('')
}
