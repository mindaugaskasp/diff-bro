import type { Result } from './Result'

// What a channel that cannot fail answered: its error is `never`, and a fault
// in main rejects the call rather than answering. A failure here is a defect.
export function unwrap<TFound>(answer: Result<TFound, unknown>): TFound {
  if (!answer.ok) throw new Error('a channel that cannot fail answered with a failure')
  return answer.value
}
