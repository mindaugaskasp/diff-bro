import type { EntryFilter } from '../Library/EntryFilter'
import { INPUT_LIMITS } from './inputLimits'
import { inputReader } from './inputReader'
import type { Vocabulary } from './Vocabulary'

export function parseFilter(raw: unknown, vocabulary: Vocabulary): EntryFilter {
  const reader = inputReader(raw, vocabulary)
  return {
    query: reader.optionalText('query', INPUT_LIMITS.query),
    tags: reader.optionalTags('tags')
  }
}
