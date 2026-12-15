import { effectiveLanguage } from './effectiveLanguage'

// The syntax an entry resolves to: the language chosen, else the one
// recorded at the last save. The content is sealed, so a row cannot detect
// it again.
export function languageOf(
  entry: { readonly language?: string; readonly detected?: string } | null | undefined
): string {
  return effectiveLanguage(entry?.language, entry?.detected ?? 'plaintext')
}
