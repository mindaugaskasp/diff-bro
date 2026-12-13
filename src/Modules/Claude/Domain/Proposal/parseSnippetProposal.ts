import { INPUT_LIMITS } from '../Input/inputLimits'
import { inputReader } from '../Input/inputReader'
import type { Vocabulary } from '../Input/Vocabulary'

export interface SnippetProposal {
  readonly name: string
  readonly note: string
  readonly content: string
  // Null for a language the editor does not know, rather than keeping it.
  readonly language: string | null
  readonly tags: string[]
}

export function parseSnippetProposal(raw: unknown, vocabulary: Vocabulary): SnippetProposal {
  const reader = inputReader(raw, vocabulary)
  const language = reader.args['language']
  const isKnown = typeof language === 'string' && vocabulary.languages.includes(language)
  return {
    name: reader.requiredText('name', INPUT_LIMITS.name),
    note: reader.optionalText('note', INPUT_LIMITS.note) ?? '',
    content: reader.body('content'),
    language: isKnown ? language : null,
    tags: reader.optionalTags('tags') ?? []
  }
}
