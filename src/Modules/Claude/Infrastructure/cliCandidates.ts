import { posix, win32 } from 'node:path'
import type { Machine } from './Machine'

// Fixed install locations, the user's own first: an app started from the Dock
// has no shell PATH.
export function cliCandidates({ home, platform }: Machine): string[] {
  if (platform === 'win32') return [win32.join(home, '.local', 'bin', 'claude.exe')]
  const own = [
    posix.join(home, '.local', 'bin', 'claude'),
    posix.join(home, '.claude', 'local', 'claude')
  ]
  const shared = platform === 'darwin' ? ['/opt/homebrew/bin/claude'] : []
  return [...own, ...shared, '/usr/local/bin/claude']
}
