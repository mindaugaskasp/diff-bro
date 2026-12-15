import type { Header } from './Header'

type Check = (given: unknown) => boolean

const FINGERPRINT = /^[0-9a-f]{32}$/
const BASE64_32 = /^[A-Za-z0-9+/]{43}=$/
const RESULTS = ['matched', 'mismatched', 'cancelled', 'expired', 'accepted', 'declined']

const textUpTo =
  (max: number): Check =>
  (given) =>
    typeof given === 'string' && given.length > 0 && given.length <= max
const matching =
  (pattern: RegExp): Check =>
  (given) =>
    typeof given === 'string' && pattern.test(given)
const isKey: Check = (given) => textUpTo(4096)(given) && String(given).startsWith('dbk1:')
const isOptionalReason: Check = (given) => given === undefined || textUpTo(64)(given)

const shapeOf = (fields: Readonly<Record<string, Check>>): ReadonlyMap<string, Check> =>
  new Map(Object.entries(fields))

// A Map, not an object: a type named `constructor` must not be found.
const SHAPES: ReadonlyMap<string, ReadonlyMap<string, Check>> = new Map([
  ['add-request', shapeOf({ key: isKey, name: textUpTo(64), commit: matching(BASE64_32) })],
  ['add-reply', shapeOf({ key: isKey, name: textUpTo(64), nonce: matching(BASE64_32) })],
  ['add-reveal', shapeOf({ nonce: matching(BASE64_32) })],
  ['add-result', shapeOf({ ['result']: (given) => RESULTS.some((known) => known === given) })],
  ['item', shapeOf({ fp: matching(FINGERPRINT) })],
  [
    'item-ack',
    shapeOf({
      ['ok']: (given) => typeof given === 'boolean',
      reason: isOptionalReason,
      sig: textUpTo(200)
    })
  ],
  ['revoke-ack', shapeOf({ sig: textUpTo(200) })],
  ['revoke', shapeOf({ fp: matching(FINGERPRINT), at: Number.isSafeInteger, sig: textUpTo(512) })]
])

function isPlain(header: unknown): header is Header {
  return (
    typeof header === 'object' &&
    header !== null &&
    Object.getPrototypeOf(header) === Object.prototype
  )
}

// Every header is one of eight known types, holds only that type's fields,
// and each field is of its kind and under its cap.
export function isValidHeader(header: unknown): header is Header {
  if (!isPlain(header)) return false
  const shape = typeof header.type === 'string' ? SHAPES.get(header.type) : undefined
  if (!shape) return false
  const hasOnlyKnown = Object.keys(header).every((key) => key === 'type' || shape.has(key))
  return hasOnlyKnown && [...shape].every(([key, isRight]) => isRight(header[key]))
}
