const MOST_LETTERS = 80

// A file name that cannot leave the folder the person picked: no
// separator, none of the characters Windows refuses, and no leading dot.
export function safeImageName(name: unknown): string {
  const stated = typeof name === 'string' ? name : ''
  const flat = stated
    .replaceAll(/[\\/:*?"<>|]/gu, '-')
    .replace(/^\.+/u, '')
    .trim()
    .slice(0, MOST_LETTERS)
  return flat === '' ? 'diff' : flat
}
