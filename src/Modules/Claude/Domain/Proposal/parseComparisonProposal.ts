import { INPUT_LIMITS } from '../Input/inputLimits'
import { inputReader } from '../Input/inputReader'
import type { TwoTexts } from '../Input/parseCompare'
import type { Vocabulary } from '../Input/Vocabulary'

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
