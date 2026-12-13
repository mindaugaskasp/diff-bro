import type { DiffTab } from '../Tab/DiffTab'

// The tab already holding a saved comparison, so that the sidebar shows
// it and does not stack another.
export function tabForEntry(
  tabs: readonly DiffTab[] | null | undefined,
  entryId: string | null | undefined
): DiffTab | undefined {
  if (entryId === null || entryId === undefined || entryId === '') return undefined
  return (tabs ?? []).find((tab) => tab.entryId === entryId)
}
