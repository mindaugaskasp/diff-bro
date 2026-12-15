import { effectiveLanguage } from '../Language/effectiveLanguage'

// A snippet's format as a tag, added on save so search finds it; none for
// plain text.
export function formatTagFor(
  ...[language, content, detect]: [string | null | undefined, string, (content: string) => string]
): string | null {
  const format = effectiveLanguage(language, detect(content))
  return format === '' || format === 'plaintext' ? null : format
}
