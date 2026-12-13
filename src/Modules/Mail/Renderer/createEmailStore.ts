import { defineStore } from 'pinia'
import type { Persistence } from '../../../Shared/Ports/Persistence'
import { t } from '../../../Shared/Ui/Locale/t'
import type { MailClient } from '../Contract/MailClient'
import { DEFAULT_NOTE } from '../Domain/defaultNote'
import { DEFAULT_SUBJECT } from '../Domain/defaultSubject'
import type {
  Answer,
  Composing,
  Draft,
  EmailActions,
  EmailPorts,
  EmailState,
  EmailStoreDefinition,
  NoGetters
} from './EmailStore'
import { handoffNotice } from './handoffNotice'

const NAME = 'email'
const FAILED: Answer = { ok: false, error: { code: 'ipc' } }

const fieldOf = (kept: unknown, name: string): unknown =>
  typeof kept === 'object' && kept !== null ? Reflect.get(kept, name) : undefined

const textOr = (given: unknown, fallback: string): string =>
  typeof given === 'string' ? given : fallback

function keptState(persistence: Persistence): EmailState {
  const kept = persistence.restore(NAME)
  return {
    subjectTemplate: textOr(fieldOf(kept, 'subjectTemplate'), DEFAULT_SUBJECT),
    noteTemplate: textOr(fieldOf(kept, 'noteTemplate'), DEFAULT_NOTE),
    shouldRevealAfterCreate: fieldOf(kept, 'revealAfterCreate') !== false,
    draft: null,
    isSending: false
  }
}

type Held = Pick<Composing, 'entry' | 'onSealed'>
type Request = Parameters<MailClient['mailHandoff']>[0]
type TemplateActions = Omit<EmailActions, 'compose' | 'cancel' | 'send'>
type ComposeActions = Pick<EmailActions, 'compose' | 'cancel' | 'send'>
type Self = EmailState & EmailActions

// Only a written file is a share. Two cancels reach the store: the save dialog,
// which wrote nothing, and the confirm, which comes after the write. Only the
// second carries a path.
function isWritten(answer: Answer): boolean {
  if (!answer.ok) return answer.error.path !== undefined
  return answer.value.kind === 'opened' || answer.value.path !== undefined
}

// Whether the caller's own copy was saved; true when there was nothing to save.
async function hasLocalCopy(answer: Answer, held: Held): Promise<boolean> {
  return !isWritten(answer) || (await held.onSealed?.()) !== false
}

async function answerOf(ports: EmailPorts, request: Request): Promise<Answer> {
  try {
    return await ports.mailHandoff(request)
  } catch {
    return FAILED
  }
}

// On disk the preference keeps the name it was first written under.
function keep(state: EmailState, persistence: Persistence): void {
  persistence.persist(NAME, {
    subjectTemplate: state.subjectTemplate,
    noteTemplate: state.noteTemplate,
    revealAfterCreate: state.shouldRevealAfterCreate
  })
}

// Fingerprints and text: an address never leaves the renderer in a request.
function requestOf(
  state: EmailState,
  draft: Draft,
  given: { readonly held: Held; readonly note: string }
): Request {
  return {
    entry: given.held.entry,
    recipientFps: [...draft.recipientFps],
    subjectTemplate: state.subjectTemplate,
    shouldReveal: state.shouldRevealAfterCreate,
    note: given.note
  }
}

function templateActions(persistence: Persistence): TemplateActions & ThisType<Self> {
  return {
    setSubjectTemplate(template): void {
      this.subjectTemplate = textOr(template, DEFAULT_SUBJECT)
      keep(this, persistence)
    },
    setNoteTemplate(template): void {
      this.noteTemplate = textOr(template, DEFAULT_NOTE)
      keep(this, persistence)
    },
    setRevealAfterCreate(preference): void {
      this.shouldRevealAfterCreate = preference === true
      keep(this, persistence)
    },
    resetTemplates(): void {
      this.subjectTemplate = DEFAULT_SUBJECT
      this.noteTemplate = DEFAULT_NOTE
      this.shouldRevealAfterCreate = true
      keep(this, persistence)
    }
  }
}

// The decrypted entry and the callback are held outside the store's state.
// Reactive state deep-proxies what it holds, and structured clone refuses a
// Proxy at the IPC boundary. It is also plaintext, with no business being
// observable or outliving its dialog.
function composeActions(ports: EmailPorts): ComposeActions & ThisType<Self> {
  let pending: Held | null = null
  return {
    compose(composing): 'opened' | 'refused' {
      const missing = composing.to.filter((recipient) => !recipient.email)
      if (missing.length > 0) {
        const who = missing.map((recipient) => recipient.label).join(', ')
        ports.showNotice(t('emailNotices.noAddressAddOne', { who }))
        return 'refused'
      }
      pending = { entry: composing.entry, onSealed: composing.onSealed }
      this.draft = { recipientFps: [...composing.recipientFps], to: [...composing.to] }
      return 'opened'
    },
    cancel(): void {
      pending = null
      this.draft = null
    },
    async send(note): Promise<void> {
      const held = pending
      if (!this.draft || !held || this.isSending) return
      this.isSending = true
      const answer = await answerOf(ports, requestOf(this, this.draft, { held, note }))
      this.isSending = false
      const isSavedLocally = await hasLocalCopy(answer, held)
      if (isWritten(answer)) this.cancel()
      ports.showNotice(handoffNotice(answer, isSavedLocally))
    }
  }
}

// Emailing a sealed diff. Nothing here sends: main seals the file, opens the
// user's own mail client and copies the file so it can be pasted in. The store
// owns the message defaults and the compose dialog, and knows nothing of keys,
// sealing or the vault.
export function createEmailStore(ports: EmailPorts): EmailStoreDefinition {
  return defineStore<'email', EmailState, NoGetters, EmailActions>(NAME, {
    state: () => keptState(ports.persistence),
    actions: { ...templateActions(ports.persistence), ...composeActions(ports) }
  })
}
