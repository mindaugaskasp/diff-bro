// The one file that knows where the Mail module's renderer code lives. The
// suite beside it is frozen through the conversion; only these bindings move.
import { createPinia, setActivePinia } from 'pinia'
import { vi } from 'vitest'
import { composePreload } from '../../../src/App/Preload/composePreload'
import { legacyMailApi } from '../../../src/App/Preload/legacyMailApi'

const world = vi.hoisted(() => {
  const notices: string[] = []
  return { notices }
})

vi.mock('../../../src/renderer/src/stores/diffStore', () => ({
  useDiffStore: (): { showNotice: (text: string) => void } => ({
    showNotice: (text): void => {
      world.notices.push(text)
    }
  })
}))

const legacyStore = await import('../../../src/renderer/src/features/email/emailStore.js')

export interface Recipient {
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

type Fields = Record<string, unknown>

const STORAGE_KEY = 'diffbro.email'

export const DEFAULT_SUBJECT: string = legacyStore.DEFAULT_SUBJECT
export const DEFAULT_NOTE: string = legacyStore.DEFAULT_NOTE

// What is kept on disk for the store, as the text it was written as.
export function keepEmailSettings(saved: string | null): void {
  if (saved === null) localStorage.removeItem(STORAGE_KEY)
  else localStorage.setItem(STORAGE_KEY, saved)
}

export function keptEmailSettings(): unknown {
  const saved = localStorage.getItem(STORAGE_KEY)
  return saved === null ? null : (JSON.parse(saved) as unknown)
}

const desk = {
  requests: [] as unknown[],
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
    const held = Promise.withResolvers<unknown>()
    desk.answer = (): Promise<unknown> => held.promise
    return (): void => {
      held.resolve(answer)
    }
  },
  requests: (): readonly unknown[] => desk.requests,
  notices: (): readonly string[] => world.notices
}

function installChannel(): void {
  const api = legacyMailApi(
    composePreload((name, request) => {
      desk.requests.push([name, request])
      return desk.answer()
    })
  )
  ;(window as unknown as { api: unknown }).api = { mailHandoff: api.mailHandoff }
}

function facadeOf(store: Fields): EmailStore {
  const call =
    (name: string) =>
    (...given: unknown[]): unknown =>
      (store[name] as (...passed: unknown[]) => unknown)(...given)
  return {
    get subjectTemplate(): string {
      return store['subjectTemplate'] as string
    },
    get noteTemplate(): string {
      return store['noteTemplate'] as string
    },
    get shouldReveal(): boolean {
      return store['revealAfterCreate'] as boolean
    },
    get draft(): EmailStore['draft'] {
      return store['draft'] as EmailStore['draft']
    },
    get isSending(): boolean {
      return store['sending'] as boolean
    },
    setSubjectTemplate: call('setSubjectTemplate'),
    setNoteTemplate: call('setNoteTemplate'),
    setReveal: call('setRevealAfterCreate'),
    resetTemplates: call('resetTemplates'),
    compose: (composing) => (call('compose')(composing) === true ? 'opened' : 'refused'),
    cancel: call('cancel'),
    send: call('send') as EmailStore['send']
  }
}

// A store built afresh over whatever is kept, as a relaunch would build it,
// with nothing left of an earlier compose.
export function openEmailStore(): EmailStore {
  setActivePinia(createPinia())
  world.notices.length = 0
  desk.requests.length = 0
  mailbox.answerWith({ ok: true, value: { kind: 'cancelled' } })
  installChannel()
  const store = facadeOf(legacyStore.useEmailStore() as unknown as Fields)
  store.cancel()
  return store
}
