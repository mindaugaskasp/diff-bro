import type { BundledSnippet, SnippetBundle } from '../../Domain/SnippetFile/SnippetBundle'
import type { SnippetEntry } from '../../Domain/Library/SnippetEntry'
import { URL_LANGUAGE } from '../../Domain/Language/urlLanguage'
import type { SnippetSelf } from '../Library/SnippetStore'

// The colours of the tags some snippets use.
function usedColors(self: SnippetSelf, snippets: readonly BundledSnippet[]): SnippetBundle['tags'] {
  const used = new Set(snippets.flatMap((snippet) => snippet.tags))
  const tags: SnippetBundle['tags'] = {}
  for (const [name, { color }] of Object.entries(self.tags)) {
    if (used.has(name)) tags[name] = { color }
  }
  return tags
}

// Some entries in the clear, with the colours of the tags they use. A
// snippet that holds a link is left out: it must never leave this machine.
// So is one that does not open, and no history travels.
export async function bundleOf(
  self: SnippetSelf,
  entries: readonly SnippetEntry[]
): Promise<SnippetBundle> {
  const snippets: BundledSnippet[] = []
  for (const entry of entries.filter((kept) => kept.language !== URL_LANGUAGE)) {
    const content = await self.load(entry.id ?? null)
    if (content === null) continue
    const { name, language = 'auto', tags } = entry
    snippets.push({ name, content, language, ['secret']: entry.secret, tags: [...tags] })
  }
  return { snippets, tags: usedColors(self, snippets) }
}
