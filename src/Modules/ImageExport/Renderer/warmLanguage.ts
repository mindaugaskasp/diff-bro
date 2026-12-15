import type { Tokenizer } from './Tokenizer'

const warmed = new Set<string>()

// Starts the load of a language's grammar, once for the app. A language
// the editor does not know just stays plain.
export function warmLanguage(tokenizer: Tokenizer, language: string): void {
  if (warmed.has(language)) return
  warmed.add(language)
  try {
    tokenizer.warm(language)
  } catch {
    // Not a language the editor knows.
  }
}
