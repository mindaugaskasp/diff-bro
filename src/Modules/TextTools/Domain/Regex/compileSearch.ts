import type { RegexSearch } from './RegexSearch'

// Always global: a walk needs lastIndex to advance, and a tester that showed
// only the first match would be answering a different question.
export function compileSearch(search: RegexSearch): RegExp {
  return new RegExp(search.pattern, [...new Set([...(search.flags ?? []), 'g'])].join(''))
}
