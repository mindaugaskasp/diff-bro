import { join } from 'node:path'

export interface ClaudePaths {
  readonly grant: string
  readonly activity: string
}

// The connection's files live with the install, not the library: consent must
// not travel with a moved or restored data folder.
export function claudePathsOf(profile: string): ClaudePaths {
  return {
    grant: join(profile, 'claude-grant.json'),
    activity: join(profile, 'claude-activity.jsonl')
  }
}
