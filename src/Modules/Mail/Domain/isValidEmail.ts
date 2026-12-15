import { normalizeEmail } from './normalizeEmail'

// RFC 5321's path limit, and its limit on the local part.
const MAX_EMAIL_LENGTH = 254
const MAX_LOCAL_LENGTH = 64

// A stored address carrying "\r\nBcc:" would inject a second header into the
// mailto: URL, so a control character is refused outright and never stripped:
// stripping invites storing the cleaned value and trusting it.
// oxlint-disable-next-line no-control-regex -- control characters are what this refuses
const HAS_CONTROL = /[\u0000-\u001f\u007f]/
// Bidi overrides and invisible separators are neither control characters nor
// whitespace. They pass every other check, then draw the address reversed in
// the confirm box, which is the fence the user reads.
const HAS_DECEPTIVE = /[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/
// Each of these could turn one stored field into two recipients or a second header.
const HAS_SEPARATOR = /[\s<>,;"\\]/
const LOCAL_SHAPE = /^[^.](?:.*[^.])?$/
const DOMAIN_SHAPE = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/i

const REFUSED_SHAPES = [HAS_CONTROL, HAS_SEPARATOR, HAS_DECEPTIVE]

function isLocalPart(local: string): boolean {
  return local.length <= MAX_LOCAL_LENGTH && LOCAL_SHAPE.test(local) && !local.includes('..')
}

function hasParts(address: string): boolean {
  const split = address.indexOf('@')
  if (split < 1 || split !== address.lastIndexOf('@')) return false
  return isLocalPart(address.slice(0, split)) && DOMAIN_SHAPE.test(address.slice(split + 1))
}

// Not an RFC-complete grammar on purpose: this refuses, it does not parse. It
// runs in main, because an HTML type="email" is a hint to a user and never a
// gate on what reaches a header.
export function isValidEmail(raw: unknown): boolean {
  const address = normalizeEmail(raw)
  if (address === '' || address.length > MAX_EMAIL_LENGTH) return false
  return !REFUSED_SHAPES.some((shape) => shape.test(address)) && hasParts(address)
}
