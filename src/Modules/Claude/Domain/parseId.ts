import { INPUT_LIMITS } from './inputLimits'
import { inputReader } from './inputReader'
import type { Vocabulary } from './Vocabulary'

export function parseId(raw: unknown, vocabulary: Vocabulary): string {
  return inputReader(raw, vocabulary).requiredText('id', INPUT_LIMITS.id)
}
