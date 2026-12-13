import type { Library } from './OnboardingState'

// A fresh install has no progress file and nothing in its library past
// the seeded examples.
export function isFreshProfile(stored: unknown, library: Library): boolean {
  const isOwn = (snippet: Library['snippets'][number]): boolean =>
    !(snippet.tags ?? []).includes(library.exampleTag)
  return stored === null || stored === undefined
    ? library.diffs === 0 && !library.snippets.some((snippet) => isOwn(snippet))
    : false
}
