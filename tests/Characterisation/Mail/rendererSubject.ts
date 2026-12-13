// The one file that knows where the Mail module's renderer code lives. The
// suite beside it was frozen through the conversion; only these bindings moved.
import { createPinia, setActivePinia } from 'pinia'
import { composePreload } from '../../../src/App/WindowApi/composePreload'
import { persistence } from '../../../src/App/RendererProcess/Persistence/persistence'
import { DEFAULT_NOTE as MODULE_DEFAULT_NOTE } from '../../../src/Modules/Mail/Domain/defaultNote'
import { DEFAULT_SUBJECT as MODULE_DEFAULT_SUBJECT } from '../../../src/Modules/Mail/Domain/defaultSubject'
import { createEmailStore } from '../../../src/Modules/Mail/renderer'

interface Recipient {
  readonly fingerprint?: string
  readonly label: string
  readonly email: string | null
}

export interface Composing {
  readonly entry: unknown
  readonly recipientFps: string[]
  readonly to: Recipient[]
  // Runs once a file was written; answers whether the local copy was saved.
  readonly onSealed?: () => unknown
}

export interface EmailStore {
  readonly subjectTemplate: string
  readonly noteTemplate: string
  readonly shouldReveal: boolean
  readonly draft: {
    readonly recipientFps: readonly string[]
    readonly to: readonly Recipient[]
  } | null
  readonly isSending: boolean
  readonly setSubjectTemplate: (text: unknown) => void
  readonly setNoteTemplate: (text: unknown) => void
  readonly setReveal: (preference: unknown) => void
  readonly resetTemplates: () => void
  readonly compose: (composing: Composing) => 'opened' | 'refused'
  readonly cancel: () => void
  readonly send: (note: string) => Promise<void>
}

const STORAGE_KEY = 'diffbro.email'

// What is kept on disk for the store, as the text it was written as.
export function keepEmailSettings(saved: string | null): void {
  if (saved === null) localStorage.removeItem(STORAGE_KEY)
  else localStorage.setItem(STORAGE_KEY, saved)
}

export function keptEmailSettings(): unknown {
  const saved = localStorage.getItem(STORAGE_KEY)
  return saved === null ? null : (JSON.parse(saved) as unknown)
}

export const DEFAULT_SUBJECT: string = MODULE_DEFAULT_SUBJECT
export const DEFAULT_NOTE: string = MODULE_DEFAULT_NOTE

const desk = {
  requests: [] as unknown[],
  notices: [] as string[],
  // What main answers a hand-off with, in the channel's own shape; a function
  // is called for it, so a case can hold the answer back or reject.
  answer: (): Promise<unknown> => Promise.resolve({ ok: true, value: { kind: 'cancelled' } })
}

// The main process on the other side of the channel.
export const mailbox = {
  answerWith: (answer: unknown): void => {
    desk.answer = (): Promise<unknown> => Promise.resolve(answer)
  },
  rejectRequests: (): void => {
    desk.answer = (): Promise<unknown> => Promise.reject(new Error('internal-error: mail:handoff'))
  },
  // Holds every answer back until the returned function is called.
  holdAnswers: (answer: unknown): (() => void) => {
    const resolvers: ((given: unknown) => void)[] = []
    const held = new Promise<unknown>((resolve) => {
      resolvers.push(resolve)
    })
    desk.answer = (): Promise<unknown> => held
    return (): void => {
      resolvers[0]?.(answer)
    }
  },
  requests: (): readonly unknown[] => desk.requests,
  notices: (): readonly string[] => desk.notices
}

// The channel as the preload exposes it to the module.
const channel = composePreload((name, request) => {
  desk.requests.push([name, request])
  return desk.answer()
})

type Store = ReturnType<ReturnType<typeof createEmailStore>>

function facadeOf(store: Store): EmailStore {
  return {
    get subjectTemplate(): string {
      return store.subjectTemplate
    },
    get noteTemplate(): string {
      return store.noteTemplate
    },
    get shouldReveal(): boolean {
      return store.shouldRevealAfterCreate
    },
    get draft(): EmailStore['draft'] {
      return store.draft as EmailStore['draft']
    },
    get isSending(): boolean {
      return store.isSending
    },
    setSubjectTemplate: store.setSubjectTemplate,
    setNoteTemplate: store.setNoteTemplate,
    setReveal: store.setRevealAfterCreate,
    resetTemplates: store.resetTemplates,
    compose: (composing) =>
      store.compose({ ...composing, entry: composing.entry as Record<string, unknown> }),
    cancel: store.cancel,
    send: store.send
  }
}

// A store built afresh over whatever is kept, as a relaunch would build it,
// with nothing left of an earlier compose.
export function openEmailStore(): EmailStore {
  setActivePinia(createPinia())
  desk.notices.length = 0
  desk.requests.length = 0
  mailbox.answerWith({ ok: true, value: { kind: 'cancelled' } })
  const useEmailStore = createEmailStore({
    persistence,
    showNotice: (text): void => {
      desk.notices.push(text)
    },
    mailHandoff: channel.mailHandoff
  })
  return facadeOf(useEmailStore())
}
