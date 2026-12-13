import { SNIPPET_TTL_MS } from './snippetTtlMs'

// What was asked to be sent, by its name, content, language and tags.
export type SentSnippet = Readonly<Record<string, unknown>>

function tagsOf(given: unknown): unknown[] {
  return Array.isArray(given) ? given.map((tag: unknown) => tag) : []
}

// A snippet made ready to send: only what the recipient needs, for a week.
// What it holds is whatever was asked for; the entry is judged afterwards.
export function snippetEntry(sent: SentSnippet, now: number): Readonly<Record<string, unknown>> {
  const snippet = {
    content: sent['content'],
    language: sent['language'] ?? 'auto',
    tags: tagsOf(sent['tags'])
  }
  const expiresAt = now + SNIPPET_TTL_MS
  return { kind: 'snippet', name: sent['name'], createdAt: now, expiresAt, snippet }
}
