import { uuidV1From } from '../../Domain/Uuid/uuidV1From'
import { randomBytes } from './randomBytes'

export function uuidV1(now = Date.now()): string {
  return uuidV1From(randomBytes(16), now)
}
