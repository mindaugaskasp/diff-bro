import { utf8Length } from '../../../../Shared/Kernel/utf8Length'
import { SNIPPET_LIMITS } from './snippetLimits'

type Limits = Readonly<Record<keyof typeof SNIPPET_LIMITS, number>>
type Refusal = 'malformed' | 'too-large'
type Fields = Readonly<Record<string, unknown>>

const isRecord = (given: unknown): given is Fields => typeof given === 'object' && given !== null
const isAbsent = (given: unknown): boolean => given === null || given === undefined
const isTextWithin = (given: unknown, bytes: number): boolean =>
  typeof given === 'string' && utf8Length(given) <= bytes

function shapeRefusal(snippet: unknown, limits: Limits): Refusal | null {
  if (!isRecord(snippet)) return 'malformed'
  const { name, content, language } = snippet
  if (!isTextWithin(name, limits.nameBytes) || typeof content !== 'string') return 'malformed'
  const isLanguage = isAbsent(language) || isTextWithin(language, limits.languageBytes)
  return isLanguage ? null : 'malformed'
}

// The tags applied to one snippet.
function tagsRefusal(tags: unknown, limits: Limits): Refusal | null {
  if (isAbsent(tags)) return null
  if (!Array.isArray(tags)) return 'malformed'
  if (tags.length > limits.tagsPerSnippet) return 'too-large'
  return tags.every((tag) => isTextWithin(tag, limits.tagBytes)) ? null : 'malformed'
}

function colorRefusal(entry: unknown, limits: Limits): Refusal | null {
  if (isAbsent(entry)) return null
  if (!isRecord(entry)) return 'malformed'
  const color = entry['color']
  return isAbsent(color) || isTextWithin(color, limits.colorBytes) ? null : 'malformed'
}

// The tag registry that travels with an export: a colour for each name.
function registryRefusal(registry: unknown, limits: Limits): Refusal | null {
  if (isAbsent(registry)) return null
  if (!isRecord(registry)) return 'malformed'
  const names = Object.keys(registry)
  if (names.length > limits.totalTags) return 'too-large'
  if (names.some((name) => utf8Length(name) > limits.tagBytes)) return 'malformed'
  return names.map((name) => colorRefusal(registry[name], limits)).find(Boolean) ?? null
}

function snippetsRefusal(snippets: readonly unknown[], limits: Limits): Refusal | null {
  let total = 0
  for (const snippet of snippets) {
    const refusal =
      shapeRefusal(snippet, limits) ?? tagsRefusal(Reflect.get(Object(snippet), 'tags'), limits)
    if (refusal) return refusal
    const size = utf8Length(String(Reflect.get(Object(snippet), 'content')))
    total += size
    if (size > limits.contentBytes || total > limits.totalContentBytes) return 'too-large'
  }
  return null
}

// Why a bundle is not one, or is too big to take; null when it is well formed
// and within its caps.
export function bundleRefusal(bundle: unknown, limits: Limits = SNIPPET_LIMITS): Refusal | null {
  if (!isRecord(bundle)) return 'malformed'
  const { snippets, tags } = bundle
  if (!Array.isArray(snippets)) return 'malformed'
  if (snippets.length > limits.snippets) return 'too-large'
  return registryRefusal(tags, limits) ?? snippetsRefusal(snippets, limits)
}
