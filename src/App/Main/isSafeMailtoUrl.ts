const MAX_MAILTO_URL_LENGTH = 4000
// Refused rather than ignored: never standardised, and the clients that once
// honoured it turned a mailto: into "read this local file and send it".
const BANNED_MAILTO_PARAMS = ['attach', 'attachment']

// Control characters are single UTF-16 units, so a unit's code tells them.
const hasControl = (text: string): boolean =>
  [...Array.from({ length: text.length }).keys()].some((place) => {
    const code = text.charCodeAt(place)
    return code < 0x20 || code === 0x7f
  })

// mailto: is a non-special scheme, so the addressee sits in the path as
// written: a%40b.co is as valid as a@b.co, and it decodes before the check.
// A malformed escape is not handed to the OS.
const hasAddressee = (url: URL): boolean => {
  try {
    return decodeURIComponent(url.pathname).includes('@')
  } catch {
    return false
  }
}

// The fragment means nothing to mailto:, so attach named there is a probe.
const hasBannedParam = (url: URL): boolean => {
  const isBanned = (key: string): boolean => BANNED_MAILTO_PARAMS.includes(key.toLowerCase())
  if ([...url.searchParams.keys()].some(isBanned)) return true
  const fragment = decodeURIComponent(url.hash).toLowerCase()
  return BANNED_MAILTO_PARAMS.some((banned) => fragment.includes(banned))
}

// Control characters are tested before the trim: the caller holds the
// untrimmed string, and a verdict on a trimmed one is about another value.
const textOf = (raw: unknown): string | null => {
  if (typeof raw !== 'string' || hasControl(raw)) return null
  const text = raw.trim()
  return text && text.length <= MAX_MAILTO_URL_LENGTH ? text : null
}

function mailtoUrlOf(raw: unknown): URL | null {
  const text = textOf(raw)
  if (text === null) return null
  try {
    const url = new URL(text)
    return url.protocol === 'mailto:' ? url : null
  } catch {
    return null
  }
}

// Only a plain yes opens the exception.
const isEmptyAllowed = (url: URL, canBeEmpty: unknown): boolean =>
  canBeEmpty === true && url.pathname === ''

// The mail hand-off's URL, built by main and checked again on the way out.
// An empty addressee only on the caller's say-so, the key hand-off's
// unaddressed draft.
export function isSafeMailtoUrl(
  raw: unknown,
  {
    ['allowEmptyAddressee']: canBeEmpty = false
  }: { readonly ['allowEmptyAddressee']?: unknown } = {}
): boolean {
  const url = mailtoUrlOf(raw)
  if (!url || hasBannedParam(url)) return false
  return hasAddressee(url) || isEmptyAllowed(url, canBeEmpty)
}
