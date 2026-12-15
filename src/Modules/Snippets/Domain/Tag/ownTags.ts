import { effectiveLanguage } from '../Language/effectiveLanguage'

interface Tagged {
  readonly tags?: readonly string[]
  readonly language?: string
  readonly detected?: string
}

// The automatic format tag stays on the entry so search finds it, but it is
// no tag of the person's.
export function ownTags(entry: Tagged): string[] {
  const format = effectiveLanguage(entry.language, entry.detected)
  return (entry.tags ?? []).filter((tag) => tag !== format)
}
