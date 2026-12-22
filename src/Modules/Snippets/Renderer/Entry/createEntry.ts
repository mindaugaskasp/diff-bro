import type { Result } from '../../../../Shared/Kernel/Result'
import { ok } from '../../../../Shared/Kernel/ok'
import { formatTagFor } from '../../Domain/Tag/formatTagFor'
import { newEntry } from './newEntry'
import type { SnippetSelf } from '../Library/SnippetStore'
import type { NewSnippet } from '../Library/NewSnippet'
import type { SnippetStorePorts } from '../Library/SnippetStorePorts'

// Seals a draft and keeps it: the new snippet's id, or why it could not be sealed.
export async function createEntry(
  ...[self, ports, draft]: [SnippetSelf, SnippetStorePorts, NewSnippet]
): Promise<Result<string, string>> {
  const { cipher, desk } = ports
  const bound = { id: crypto.randomUUID(), aadSalt: crypto.randomUUID(), createdAt: Date.now() }
  const { id, aadSalt: salt, createdAt } = bound
  const binding = desk.bindingOf({ id, salt, createdAt, isSecret: draft.isSecret === true })
  const sealed = await cipher.seal(draft.content, binding)
  if (!sealed.ok) return sealed
  const format = formatTagFor(draft.language, draft.content, desk.detect)
  const tags = self.registerTags([...(draft.tags ?? []), format], draft.tagColors)
  const detected = desk.detect(draft.content)
  self.entries.push(newEntry(draft, { bound, box: sealed.value, detected, tags }))
  if (draft.shouldMark !== false) desk.markNewRow(bound.id)
  self.persist()
  return ok(bound.id)
}
