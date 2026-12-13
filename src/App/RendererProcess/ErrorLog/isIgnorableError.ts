import { carriedReason } from './carriedReason'
import { fieldOf } from '../WindowApi/fieldOf'
import { stringOf } from './stringOf'

// Framework noise the reader did not cause and cannot act on. The last is
// Monaco's diff worker losing a race with a model swap; the next diff wins.
const IGNORED: readonly RegExp[] = [
  /cancell?ed/i,
  /CancellationError/i,
  /ResizeObserver loop/i,
  /^Script error\.?$/i,
  /no diff result available/i
]

export function isIgnorableError(reported: unknown): boolean {
  const reason = carriedReason(reported)
  const name = stringOf(fieldOf(reason, 'name'))
  const message = stringOf(fieldOf(reason, 'message') ?? reason)
  const text = `${name} ${message}`.trim()
  return IGNORED.some((pattern) => pattern.test(text))
}
