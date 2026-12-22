import type { ComposeLibrary } from './ComposeLibrary'
interface Draft {
  readonly name: string
  readonly content: string
  readonly language: string
  readonly tags: readonly string[]
  readonly isContentChanged: boolean
}

// Keeps the draft; the id it is kept under, or null where the vault
// refused it. A creation has no past, so it says nothing of a change.
export async function saveDraft(
  ...[library, editingId, draft]: [ComposeLibrary, string | null, Draft]
): Promise<string | null> {
  const { isContentChanged, ...fields } = draft
  if (library.isWritable?.() === false) return null
  if (editingId === null) return library.create({ ...fields, tags: [] })
  await library.update(editingId, { ...fields, isContentChanged })
  return editingId
}
