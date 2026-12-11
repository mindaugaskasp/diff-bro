import { SERVER_NAME } from './serverName'
import type { Setup } from './Setup'

export type ServerEntry = Pick<Setup, 'command' | 'args'>

function fieldOf(found: unknown, name: string): unknown {
  return typeof found === 'object' && found !== null && !Array.isArray(found)
    ? Reflect.get(found, name)
    : undefined
}

function parsedOr(text: unknown): unknown {
  try {
    return typeof text === 'string' ? JSON.parse(text) : null
  } catch {
    return null
  }
}

// This app's entry in a Claude config, or null when there is none to trust.
export function serverEntryOf(text: unknown): ServerEntry | null {
  const entry = fieldOf(fieldOf(parsedOr(text), 'mcpServers'), SERVER_NAME)
  const command = fieldOf(entry, 'command')
  if (typeof command !== 'string') return null
  const args: unknown = fieldOf(entry, 'args')
  return { command, args: Array.isArray(args) ? args.map(String) : [] }
}
