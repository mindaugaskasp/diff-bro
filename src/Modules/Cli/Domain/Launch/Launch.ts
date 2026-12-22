import type { Command } from './Command'

// A launch as read: the command to route, or why there is none. Both are null
// for a launch that carried no command at all.
export interface Launch {
  readonly command: Command | null
  readonly error: string | null
}
