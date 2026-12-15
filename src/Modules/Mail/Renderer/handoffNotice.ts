import { t } from '../../../Shared/Ui/Locale/t'
import type { MailClient } from '../Contract/MailClient'
import { HANDOFF_ERROR_KEYS } from '../Domain/handoffErrorKeys'

type Answer = Awaited<ReturnType<MailClient['mailHandoff']>>
type Refusal = Extract<Answer, { ok: false }>['error']
type Opened = Extract<Extract<Answer, { ok: true }>['value'], { kind: 'opened' }>

// The fallback stays about email: "That failed." does not say which of the
// things the user was doing went wrong. A file that exists is always named:
// not saying so orphans it.
function refusalNotice(refusal: Refusal): string {
  if (refusal.code === 'no-address') {
    return t('emailNotices.noAddressFor', { who: (refusal.who ?? []).join(', ') })
  }
  const why = t(HANDOFF_ERROR_KEYS.get(refusal.code) ?? 'emailNotices.couldNotOpenYourMail')
  if (refusal.path === undefined) return why
  return t('emailNotices.savedAs', { why, file: refusal.name ?? refusal.path })
}

function openedNotice(opened: Opened, hasLocalCopy: boolean): string {
  if (!hasLocalCopy) return t('emailNotices.openNoLocalCopy', { name: opened.name })
  return t(opened.isCopied ? 'emailNotices.openAndCopied' : 'emailNotices.openAttach', {
    name: opened.name
  })
}

// What to tell the user a hand-off came to.
export function handoffNotice(answer: Answer, hasLocalCopy: boolean): string {
  if (!answer.ok) return refusalNotice(answer.error)
  if (answer.value.kind === 'opened') return openedNotice(answer.value, hasLocalCopy)
  return t(
    answer.value.path === undefined
      ? 'emailNotices.cancelledNothingWasSealedOr'
      : 'emailNotices.nothingWasOpenedTheSealed'
  )
}
