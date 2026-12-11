import { INPUT_LIMITS } from './inputLimits'
import { inputReader } from './inputReader'
import type { TwoTexts } from './parseCompare'
import type { Vocabulary } from './Vocabulary'

export interface ComparisonProposal extends TwoTexts {
  readonly name: string
  readonly note: string
}

export function parseComparisonProposal(raw: unknown, vocabulary: Vocabulary): ComparisonProposal {
  const reader = inputReader(raw, vocabulary)
  return {
    name: reader.requiredText('name', INPUT_LIMITS.name),
    note: reader.optionalText('note', INPUT_LIMITS.note) ?? '',
    left: reader.body('left'),
    right: reader.body('right')
  }
}
