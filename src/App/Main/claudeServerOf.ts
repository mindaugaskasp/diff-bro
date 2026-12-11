import { type ServerPorts, inboxDirectoryOf, mcpSession } from '../../Modules/Claude/index'
import { fieldOf } from './fieldOf'
import { inboxOf } from './inboxOf'
import type { LegacyClaudeServer } from './LegacyClaude'

type Differ = ServerPorts['differ']
type Library = ServerPorts['library']

function countOf(lines: unknown, sign: string): number {
  if (!Array.isArray(lines)) return 0
  return lines.filter((line: unknown) => fieldOf(line, 'sign') === sign).length
}

// Null when a side is too long to compare.
function differOf(legacy: LegacyClaudeServer): Differ {
  return (left, right, labels) => {
    const lines = legacy.diffLines(left, right)
    if (fieldOf(lines, 'error') !== undefined) return null
    const patch = fieldOf(legacy.toUnifiedDiff(left, right, labels), 'patch')
    const found = fieldOf(lines, 'lines')
    return { patch: String(patch), added: countOf(found, '+'), removed: countOf(found, '-') }
  }
}

function libraryOf(legacy: LegacyClaudeServer): Library {
  return {
    snippetsText: () => legacy.snippetsText(),
    vaultText: () => legacy.vaultText(),
    openedText: (key, entry, aad) => legacy.vaultDecrypt(key, entry, aad),
    snippetAad: (entry) => legacy.snippetAad(entry['id'], entry['aadSalt'], entry['createdAt']),
    diffAad: (entry) =>
      legacy.diffAad(entry['id'], entry['createdAt'], entry['expiresAt'], entry['from'])
  }
}

// The server a Claude app starts, over the legacy vault, library and inbox.
export function claudeServerOf(legacy: LegacyClaudeServer): ReturnType<typeof mcpSession> {
  return mcpSession({
    profile: () => legacy.profile(),
    key: () => legacy.key(),
    inbox: inboxOf(legacy.inbox, () => inboxDirectoryOf(legacy.profile())),
    library: libraryOf(legacy),
    differ: differOf(legacy),
    vocabulary: {
      languages: legacy.languages,
      maxTagDepth: legacy.maxTagDepth,
      isTagTooDeep: (tag) => legacy.isTagTooDeep(tag)
    },
    version: legacy.version,
    now: () => legacy.now()
  })
}
