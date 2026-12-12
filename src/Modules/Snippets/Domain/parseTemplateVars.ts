import { BLANK_PATTERN } from './blankPattern'

// The distinct blanks of a text, in first-seen order.
export function parseTemplateVars(text: string | null | undefined): string[] {
  const names = [...(text ?? '').matchAll(BLANK_PATTERN)].map((match) => match[1] ?? '')
  return [...new Set(names)]
}
