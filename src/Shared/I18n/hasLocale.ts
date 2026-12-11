import type { Messages } from './allMessages.ts'

// An own key, not `in`: constructor and toString are in every object, and the
// answer selects a message set.
export function hasLocale(messages: Messages, id: unknown): id is string {
  return typeof id === 'string' && Object.hasOwn(messages, id)
}
