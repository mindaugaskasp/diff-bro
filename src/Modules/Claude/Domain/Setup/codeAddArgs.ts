import { SERVER_NAME } from './serverName'
import type { Setup } from './Setup'

// Arguments, never a line a shell reads: registered for every Claude Code session.
export function codeAddArgs(setup: Pick<Setup, 'command' | 'args'>): string[] {
  return ['mcp', 'add', '--scope', 'user', SERVER_NAME, '--', setup.command, ...setup.args]
}
