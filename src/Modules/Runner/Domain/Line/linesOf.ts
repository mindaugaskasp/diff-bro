import { isRunnableLanguage } from '../Language/isRunnableLanguage'
import { lineScansFor } from './lineScansFor'
import { syntaxOf } from './syntaxOf'
import type { Lines } from './Lines'

// A snippet's lines as scanned, or null for a language that cannot run.
export function linesOf(language: unknown, text: string): Lines | null {
  const syntax = syntaxOf(language)
  if (syntax === null || !isRunnableLanguage(language)) return null
  return { language, scans: lineScansFor(syntax, text) }
}
