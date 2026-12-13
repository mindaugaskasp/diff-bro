import { MAX_KEY_NAME } from './maxKeyName'
import { nameHolder } from './nameHolder'
import { nameSegments } from './nameSegments'
import { normalizeKeyName } from './normalizeKeyName'

interface Named {
  readonly fingerprint: string
  readonly label: string
}

const FIRST_SUFFIX = 2

function numberedName(stem: string, count: number): string {
  const suffix = ` (${String(count)})`
  const head = nameSegments(stem)
    .slice(0, MAX_KEY_NAME - suffix.length)
    .join('')
  return head.trimEnd() + suffix
}

// The name with the first free " (n)" after it, shortened so it still fits.
export function distinctKeyName(
  name: unknown,
  trusted: readonly Named[],
  fingerprint: string | null = null
): string {
  const stem = normalizeKeyName(name)
  let count = FIRST_SUFFIX
  while (nameHolder(trusted, numberedName(stem, count), fingerprint)) count += 1
  return numberedName(stem, count)
}
