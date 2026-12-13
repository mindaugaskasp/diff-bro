import type { Draft } from './Draft'

const MAX_NAME_CHARS = 200
const FALLBACK_NAME = 'Imported snippet'

const isRecord = (parsed: unknown): parsed is Readonly<Record<string, unknown>> =>
  typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)

function bodyText(body: unknown): string | null {
  if (Array.isArray(body)) return body.join('\n')
  const isScalar = typeof body === 'string' || typeof body === 'number' || typeof body === 'boolean'
  return isScalar ? String(body) : null
}

function draftOf(name: string, defined: unknown): Draft | null {
  const content = isRecord(defined) ? bodyText(defined['body']) : null
  if (content === null) return null
  const cleaned = name.trim().slice(0, MAX_NAME_CHARS)
  return {
    name: cleaned === '' ? FALLBACK_NAME : cleaned,
    content,
    language: 'auto',
    tags: ['imported']
  }
}

function parsedJson(text: string): unknown {
  try {
    const parsed: unknown = JSON.parse(text)
    return parsed
  } catch {
    return null
  }
}

// A VS Code snippets file, an object of { prefix?, body, scope? }, as one
// draft for each entry with a body; null for text that is not one.
export function vsCodeDrafts(text: string): Draft[] | null {
  const parsed = parsedJson(text)
  if (!isRecord(parsed)) return null
  const drafts = Object.entries(parsed).flatMap(([name, defined]) => draftOf(name, defined) ?? [])
  return drafts.length > 0 ? drafts : null
}
