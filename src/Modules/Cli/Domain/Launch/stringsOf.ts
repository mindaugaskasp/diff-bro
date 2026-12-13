// argv is whatever the launch handed over: only its strings are words.
export function stringsOf(argv: unknown): string[] {
  if (!Array.isArray(argv)) return []
  return argv.filter((word): word is string => typeof word === 'string')
}
