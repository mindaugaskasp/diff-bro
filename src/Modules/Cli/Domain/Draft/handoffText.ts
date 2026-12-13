import type { Draft } from './Draft'
import { paint } from '../Terminal/paint'
import type { Term } from '../Terminal/Term'
import type { Translate } from '../Launch/Translate'

export interface Telling {
  readonly term: Term
  readonly translate: Translate
}

// What the asking process can honestly say once the draft is away. Not "saved":
// the draft crosses the single-instance lock one way, so this process never
// learns whether the one that saves succeeded.
export function handoffText(draft: Draft, { term, translate }: Telling): string {
  const lineCount = draft.content === '' ? 0 : draft.content.split('\n').length
  const facts = [
    // The app names an unnamed snippet, and this process cannot ask what it chose.
    paint('bold', draft.name || translate('cliPrompt.unnamed'), term),
    draft.language === 'auto' ? translate('cliPrompt.detected') : draft.language,
    translate('cliPrompt.lineCount', lineCount),
    translate('cliPrompt.taggedWith', { tags: paint('amber', draft.tags.join(' '), term) })
  ].join(paint('dim', ' · ', term))
  return `${paint('green', '✓', term)} ${translate('cliPrompt.handedOver')}\n  ${facts}`
}
