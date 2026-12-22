import type { Arrival } from './Arrival'
import type { Fields } from './Fields'
const fieldsOf = (given: unknown): Fields =>
  typeof given === 'object' && given !== null ? { ...given } : {}

// What Sharing opened, as a diff to keep. The sender's tags are not trusted:
// only a list is taken, and the registry cleans and caps it.
export function arrivalOf(answer: Fields): Arrival {
  const { name, snapshot, createdAt, expiresAt, tags } = fieldsOf(answer['entry'])
  const sender = answer['from']
  return {
    name: typeof name === 'string' ? name : '',
    payload: snapshot,
    createdAt: Number(createdAt),
    expiresAt: typeof expiresAt === 'number' ? expiresAt : null,
    tags: Array.isArray(tags) ? tags : [],
    from: typeof sender === 'string' ? sender : null
  }
}
