// A path inside a repository, as git spells it: posix whatever the platform.
// Null for one that is absolute, reads as an option or climbs out.
export function repositoryPath(path: unknown): string | null {
  const posix = typeof path === 'string' ? path.replaceAll('\\', '/') : ''
  const isInside = posix !== '' && !posix.startsWith('/') && !posix.startsWith('-')
  return isInside && !posix.split('/').includes('..') ? posix : null
}
