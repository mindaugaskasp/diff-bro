import type { Draft } from './Draft'

const TEXTS = ['name', 'language', 'content']

// A draft arrives from a file another process wrote.
export function isDraft(found: unknown): found is Draft {
  if (typeof found !== 'object' || found === null) return false
  const fields: Readonly<Record<string, unknown>> = { ...found }
  return TEXTS.every((key) => typeof fields[key] === 'string') && Array.isArray(fields['tags'])
}
