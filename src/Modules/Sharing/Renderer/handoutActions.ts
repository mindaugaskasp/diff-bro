import { t } from '../../../Shared/Ui/Locale/t'
import { keyNameNotice } from '../Domain/KeyName/keyNameNotice'
import type { KeyActions, Self, SharingStorePorts } from './SharingStore'

type Handing = Pick<KeyActions, 'exportKey' | 'copyKey' | 'emailKey'>
type Saying = Pick<KeyActions, 'noticeKeyName' | 'noticeBadEmail'>

type Answer = { readonly ok: true } | { readonly ok: false; readonly error: string }

// A name main refused is said, and the naming dialog comes back to fix it:
// answers whether that is what happened.
function isSentBackForName(store: Self, refusal: string): boolean {
  const isAboutName = keyNameNotice(refusal) !== null
  store.noticeKeyName(refusal)
  if (isAboutName) Object.assign(store, { isKeyDialogOpen: true })
  return isAboutName
}

// The key is handed out and the dialog closes with what to do next; any
// other refusal is left unsaid, as it always was.
function closeOnHandout(...[store, answer, said]: [Self, Answer, () => void]): void {
  if (!answer.ok) {
    isSentBackForName(store, answer.error)
    return
  }
  Object.assign(store, { isKeyDialogOpen: false })
  said()
}

const EMAIL_REFUSALS = new Map([['no-mail-app', 'shareNotices.keyEmailNoMailApp']])

function emailNoticeKey(refusal: string | null): string {
  if (refusal === null) return 'shareNotices.keyEmailOpened'
  return EMAIL_REFUSALS.get(refusal) ?? 'shareNotices.keyEmailFailed'
}

function handing({ client, mail, desk }: SharingStorePorts): Handing & ThisType<Self> {
  return {
    async exportKey(label): Promise<void> {
      const answer = await client.exportKey({ label })
      if (!answer.ok && answer.error === 'cancelled') return
      closeOnHandout(this, answer, () => {
        desk.showNotice(t('shareNotices.keySaved'))
      })
    },
    async copyKey(label): Promise<void> {
      const answer = await client.copyKey({ label })
      closeOnHandout(this, answer, () => {
        desk.showNotice(t('shareNotices.keyCopied'))
      })
    },
    // Main stages the file, puts it on the clipboard and opens a draft with
    // no addressee. A closed dialog keeps this one open: nothing happened.
    async emailKey(label): Promise<void> {
      const outcome = await mail.emailKey(label, mail.shouldReveal())
      if (outcome.kind === 'closed') return
      const refusal = outcome.kind === 'refused' ? outcome.code : null
      if (refusal !== null && isSentBackForName(this, refusal)) return
      this.isKeyDialogOpen = false
      desk.showNotice(t(emailNoticeKey(refusal)))
    }
  }
}

function saying({ desk }: SharingStorePorts): Saying {
  return {
    noticeKeyName: (refusal): void => {
      const notice = keyNameNotice(refusal)
      if (notice) desk.showNotice(t(notice.key, notice.named))
    },
    noticeBadEmail: (): void => {
      desk.showNotice(t('shareNotices.thatIsNotAUsable'))
    }
  }
}

export function handoutActions(ports: SharingStorePorts): Handing & Saying & ThisType<Self> {
  return { ...handing(ports), ...saying(ports) }
}
