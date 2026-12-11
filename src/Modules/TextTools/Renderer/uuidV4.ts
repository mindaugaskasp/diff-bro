import { stampUuid } from '../Domain/stampUuid'
import { randomBytes } from './randomBytes'

export function uuidV4(): string {
  return stampUuid(randomBytes(16), 4)
}
