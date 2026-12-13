import { inputReader } from './inputReader'
import type { Vocabulary } from './Vocabulary'

export interface TwoTexts {
  readonly left: string
  readonly right: string
}

export function parseCompare(raw: unknown, vocabulary: Vocabulary): TwoTexts {
  const reader = inputReader(raw, vocabulary)
  return { left: reader.body('left'), right: reader.body('right') }
}
