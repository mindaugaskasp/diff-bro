// Not the global pattern: `test` on one advances, so it would answer
// differently on alternate calls.
const ANY_PLACEHOLDER = /\{\{\s*[a-zA-Z]+\s*\}\}/u

// Whether a text has anything to expand, which drives the live hint.
export function hasTemplate(text: string | null | undefined): boolean {
  return typeof text === 'string' && ANY_PLACEHOLDER.test(text)
}
