import { SERVER_NAME } from './serverName'
import type { ServerEntry } from './serverEntryOf'

type Fields = Readonly<Record<string, unknown>>

function isRecord(found: unknown): found is Fields {
  return typeof found === 'object' && found !== null && !Array.isArray(found)
}

function configOf(text: string | null): unknown {
  try {
    return text === null ? {} : JSON.parse(text)
  } catch {
    return null
  }
}

// Claude Desktop's config with this app in it, every other key and server
// kept. Null for a file that did not parse: it is never written over.
export function mergedDesktopConfig(text: string | null, setup: ServerEntry): string | null {
  const config = configOf(text)
  if (!isRecord(config)) return null
  const servers = config['mcpServers'] ?? {}
  if (!isRecord(servers)) return null
  const entry = { command: setup.command, args: [...setup.args] }
  const merged = { ...config, mcpServers: { ...servers, [SERVER_NAME]: entry } }
  return `${JSON.stringify(merged, null, 2)}\n`
}
