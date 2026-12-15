import { uuidV7From } from '../../Domain/Uuid/uuidV7From'
import { randomBytes } from './randomBytes'

export function uuidV7(now = Date.now()): string {
  return uuidV7From(randomBytes(16), now)
}
