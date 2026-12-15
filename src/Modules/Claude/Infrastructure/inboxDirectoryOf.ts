import { join } from 'node:path'

// Where proposals wait, inside the profile.
export function inboxDirectoryOf(profile: string): string {
  return join(profile, 'claude-inbox')
}
