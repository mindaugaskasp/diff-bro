import { URL_LANGUAGE } from '../../Domain/Language/urlLanguage'
import type { NewSnippet } from '../Library/SnippetStore'

const textOr = <TFallback>(kept: unknown, fallback: TFallback): string | TFallback =>
  typeof kept === 'string' ? kept : fallback

function draftOf(kept: unknown): NewSnippet | null {
  const snippet: Readonly<Record<string, unknown>> =
    typeof kept === 'object' && kept !== null ? { ...kept } : {}
  const { content, language, tags } = snippet
  // A crafted bundle cannot plant a link either.
  if (typeof content !== 'string' || language === URL_LANGUAGE) return null
  return {
    name: textOr(snippet['name'], null),
    content,
    language: textOr(language, 'auto'),
    isSecret: snippet['secret'] === true,
    tags: Array.isArray(tags) ? tags.filter((tag) => typeof tag === 'string') : [],
    shouldMark: false
  }
}

// The snippets a bundle holds, as drafts to seal: a bundle is a file's
// contents, so every field is checked.
export function restoredDrafts(bundle: unknown): NewSnippet[] {
  const snippets: unknown = Reflect.get(Object(bundle), 'snippets')
  return Array.isArray(snippets) ? snippets.flatMap((kept: unknown) => draftOf(kept) ?? []) : []
}
