import { SERVER_NAME } from './serverName'

export function codeRemoveArgs(): string[] {
  return ['mcp', 'remove', '--scope', 'user', SERVER_NAME]
}
