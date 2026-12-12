const REVEALABLE = ['vault', 'snippets']

// The store file Show in folder may select: only the two holding saved items.
export function revealableStoreFile(name: unknown): string | null {
  return typeof name === 'string' && REVEALABLE.includes(name) ? `${name}.json` : null
}
