import type { Draft } from './Draft'
import { minuteStamp } from './minuteStamp'
import { syntaxFor } from './syntaxFor'
import type { Translate } from '../Launch/Translate'

export interface Answers {
  readonly name?: unknown
  readonly syntax?: unknown
  readonly content?: unknown
  readonly tags?: unknown
  // True only for a syntax typed at the prompt that printed the rows.
  readonly isNumbered?: boolean
  readonly now?: Date
}

export interface Offer {
  readonly syntaxes: readonly string[]
  readonly translate: Translate
}

function textOf(given: unknown): string {
  return typeof given === 'string' || typeof given === 'number' ? String(given) : ''
}

function tagsOf(given: unknown): string[] {
  const tags = Array.isArray(given) ? given : []
  return tags.map((tag) => textOf(tag).trim()).filter((tag) => tag !== '')
}

// What the answers add up to, or null when there is nothing to save. Always
// tagged cli, so a snippet made from the terminal stays findable as one; an
// unnamed one says when it was made and where it came from.
export function draftFrom(answers: Answers, offer: Offer): Draft | null {
  const content = textOf(answers.content)
  if (content.trim() === '') return null
  const stamp = minuteStamp(answers.now ?? new Date())
  return {
    name: textOf(answers.name).trim() || offer.translate('cliPrompt.cliSnippetName', { stamp }),
    language: syntaxFor(answers.syntax, offer.syntaxes, answers.isNumbered === true),
    content,
    tags: ['cli', ...tagsOf(answers.tags)]
  }
}
