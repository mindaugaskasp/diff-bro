import { uuidV6From } from '../../Domain/Uuid/uuidV6From'
import { randomBytes } from './randomBytes'

export function uuidV6(now = Date.now()): string {
  return uuidV6From(randomBytes(16), now)
}
