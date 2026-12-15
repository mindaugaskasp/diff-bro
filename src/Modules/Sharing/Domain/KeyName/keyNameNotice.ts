import { MAX_KEY_NAME } from './maxKeyName'

export interface Notice {
  readonly key: string
  readonly named?: Readonly<Record<string, unknown>>
}

// What a refusal about a key's name says, or null for one that is about
// something else.
export function keyNameNotice(refusal: unknown): Notice | null {
  if (refusal === 'name-too-long') {
    return { key: 'shareNotices.keyNameTooLong', named: { max: MAX_KEY_NAME } }
  }
  if (refusal === 'name-taken') return { key: 'shareNotices.keyNameTaken' }
  return refusal === 'name-empty' ? { key: 'keyName.empty' } : null
}
