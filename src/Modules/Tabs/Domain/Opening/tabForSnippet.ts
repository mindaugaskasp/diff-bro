import type { DiffTab } from '../Tab/DiffTab'

// The tab already holding a snippet, so that it is shown and not opened
// twice.
export function tabForSnippet(
  tabs: readonly DiffTab[] | null | undefined,
  snippetId: string | null | undefined
): DiffTab | undefined {
  if (snippetId === null || snippetId === undefined || snippetId === '') return undefined
  return (tabs ?? []).find((tab) => tab.kind === 'snippet' && tab.snippet?.id === snippetId)
}
