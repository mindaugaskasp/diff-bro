import { type ServerPorts, inboxDirectoryOf, mcpSession } from '../../../Modules/Claude/index'
import { diffLines, toUnifiedDiff } from '../../../Modules/Comparison/index'
import {
  diffBinding,
  openText,
  snippetBinding,
  snippetBindingV2
} from '../../../Modules/Vault/index'
import { inboxOf } from './inboxOf'
import type { LegacyClaudeServer } from './LegacyClaude'

type Differ = ServerPorts['differ']
type Library = ServerPorts['library']

// Null when a side is too long to compare.
const differ: Differ = (left, right, labels) => {
  const lines = diffLines(left, right)
  const patch = toUnifiedDiff(left, right, labels)
  if (!lines.ok || !patch.ok) return null
  const countOf = (sign: string): number => lines.value.filter((line) => line.sign === sign).length
  return { patch: patch.value, added: countOf('+'), removed: countOf('-') }
}

function libraryOf(legacy: LegacyClaudeServer): Library {
  return {
    snippetsText: () => legacy.snippetsText(),
    vaultText: () => legacy.vaultText(),
    openedText: (key, entry, aad) => openText(key, entry, aad),
    snippetAad: (entry) =>
      entry['binding'] === 2
        ? snippetBindingV2({
            id: entry['id'],
            salt: entry['aadSalt'],
            createdAt: entry['createdAt'],
            isSecret: entry['secret'] === true
          })
        : snippetBinding(entry['id'], entry['aadSalt'], entry['createdAt']),
    diffAad: (entry) =>
      diffBinding(entry['id'], entry['createdAt'], entry['expiresAt'], entry['from'])
  }
}

// The server a Claude app starts, over the vault and the legacy library.
export function claudeServerOf(legacy: LegacyClaudeServer): ReturnType<typeof mcpSession> {
  return mcpSession({
    profile: () => legacy.profile(),
    key: () => legacy.key(),
    inbox: inboxOf(() => inboxDirectoryOf(legacy.profile())),
    library: libraryOf(legacy),
    differ,
    vocabulary: {
      languages: legacy.languages,
      maxTagDepth: legacy.maxTagDepth,
      isTagTooDeep: (tag) => legacy.isTagTooDeep(tag)
    },
    version: legacy.version,
    now: () => legacy.now()
  })
}
