import type { SnippetEntry } from '../../Domain/Library/SnippetEntry'
import type { SnippetSelf } from '../Library/SnippetStore'
import { entryBinding } from './entryBinding'
import { resealedEntry } from './resealedEntry'
import type { SnippetStorePorts } from '../Library/SnippetStorePorts'

// Moves an entry to the binding that holds the secret flag asked for. False,
// and nothing changed, when the key cannot be had or the box does not open.
export async function isRebound(
  ...[self, ports, entry, isSecret]: [
    SnippetSelf,
    SnippetStorePorts,
    SnippetEntry & { readonly id: string },
    boolean
  ]
): Promise<boolean> {
  const box = { iv: entry.iv ?? '', ['data']: entry.data ?? '' }
  const opened = await ports.cipher.open(box, entryBinding(ports.desk, entry))
  if (!opened.ok) {
    Object.assign(self, { keyError: opened.error })
    return false
  }
  if (opened.value === null) return false
  const moved = await resealedEntry(ports, entry, { content: opened.value, isSecret })
  if (!moved.ok) {
    Object.assign(self, { keyError: moved.error })
    return false
  }
  Object.assign(entry, moved.value)
  return true
}
