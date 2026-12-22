import type { Command } from './Command'

type OwnFile = Extract<Command, { name: 'add-trusted-key' | 'import-shared-diff' }>

const endingIn = (files: readonly string[], ending: string): string | undefined =>
  files.find((file) => file.toLowerCase().endsWith(ending))

// A key before a sealed diff, the order a drop takes them in.
export function ownFileOf(files: readonly string[]): OwnFile | null {
  const keyPath = endingIn(files, '.diffbrokey')
  if (keyPath !== undefined) return { name: 'add-trusted-key', path: keyPath }
  const sealedPath = endingIn(files, '.diffbro')
  return sealedPath === undefined ? null : { name: 'import-shared-diff', path: sealedPath }
}
