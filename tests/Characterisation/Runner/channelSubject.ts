// The one file that knows how the Runner's channels are served. The suite
// beside it was frozen through the conversion; only these bindings moved.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { vi } from 'vitest'
import { startModules } from '../../../src/App/MainProcess/startModules'
import { createTranslator } from '../../../src/Shared/I18n/createTranslator'
import { idleLegacyMain } from '../../App/MainProcess/Legacy/idleLegacyMain'

type Fields = Readonly<Record<string, unknown>>
type Listener = (event: unknown, request: unknown) => Promise<unknown>

interface Question {
  readonly message: string
  readonly detail: string
  readonly buttons: readonly string[]
}

const directory = mkdtempSync(join(tmpdir(), 'diffbro-runner-channels-'))
const runnersFile = join(directory, 'runners.json')
const listeners = new Map<string, Listener>()
const quitListeners: (() => void)[] = []
let storeText: string | null = null

// The native dialogs main shows, answered as the suite says.
export const dialogs = {
  questions: [] as Question[],
  pickTitles: [] as string[],
  // One per question, in order: whether the user goes on. None left is a cancel.
  answers: [] as boolean[],
  // One per file picker, in order: the path picked, or null for a cancel.
  picks: [] as (string | null)[],
  // Runs while a question is on screen.
  whileAsked: null as (() => void) | null
}

vi.mock('electron', () => ({
  app: { ['getPath']: (): string => directory, ['getLocale']: (): string => 'en' },
  ['BrowserWindow']: {
    fromWebContents: (): undefined => undefined,
    ['getAllWindows']: (): [] => []
  },
  // Main now asks over no window with the options alone; the options are the last given.
  dialog: {
    showMessageBox: (...given: Fields[]): Promise<{ response: number }> => {
      const options = given.at(-1) ?? {}
      dialogs.questions.push({
        message: String(options['message']),
        detail: String(options['detail']),
        buttons: options['buttons'] as string[]
      })
      dialogs.whileAsked?.()
      return Promise.resolve({ response: dialogs.answers.shift() === true ? 1 : 0 })
    },
    showOpenDialog: (...given: Fields[]): Promise<Fields> => {
      const options = given.at(-1) ?? {}
      dialogs.pickTitles.push(String(options['title']))
      const picked = dialogs.picks.shift() ?? null
      return Promise.resolve({
        canceled: picked === null,
        filePaths: picked === null ? [] : [picked]
      })
    }
  }
}))

vi.mock('../../../src/App/MainProcess/Vault/vault', () => ({
  VAULT: { storeText: (): string | null => storeText }
}))

// The module as the app starts it: the legacy main process lends Electron's
// dialogs, the profile and the library through App/Main's runnerLent.
const { runnerLent } = await import('../../../src/App/MainProcess/Runner/runnerLent')

startModules({
  ...idleLegacyMain(),
  ipcMain: {
    handle: (name, listener): void => {
      listeners.set(name, listener)
    }
  },
  app: {
    ['getPath']: () => directory,
    on: (_name, listener): void => {
      quitListeners.push(() => void listener())
    }
  },
  runner: runnerLent,
  translate: createTranslator('en')
})

// ── the profile ──────────────────────────────────────────────────────────────

export function resetProfile(): void {
  rmSync(runnersFile, { force: true })
  storeText = null
  dialogs.questions.length = 0
  dialogs.pickTitles.length = 0
  dialogs.answers.length = 0
  dialogs.picks.length = 0
  dialogs.whileAsked = null
}

export function removeProfile(): void {
  rmSync(directory, { force: true, recursive: true })
}

export function putRunners(raw: unknown): void {
  writeFileSync(runnersFile, typeof raw === 'string' ? raw : JSON.stringify(raw))
}

// The runners file as it sits on disk, or null when there is none.
export function runnersOnDisk(): Fields | null {
  try {
    return JSON.parse(readFileSync(runnersFile, 'utf8')) as Fields
  } catch {
    return null
  }
}

export function setSnippets(entries: readonly unknown[]): void {
  storeText = JSON.stringify({ entries })
}

// ── a window ─────────────────────────────────────────────────────────────────

interface RunEvent {
  readonly name: string
  readonly key: unknown
  readonly runId: unknown
  readonly stream?: string
  readonly text?: string
  readonly reason?: string
  readonly code?: number | null
}

export interface Window {
  readonly id: number
  readonly events: RunEvent[]
  // Closes the window, as the user would.
  readonly close: () => void
  readonly sender: unknown
}

let windowCount = 0

export function openWindow(): Window {
  windowCount += 1
  const events: RunEvent[] = []
  const closers: (() => void)[] = []
  let isGone = false
  const sender = {
    id: windowCount,
    isDestroyed: (): boolean => isGone,
    send: (channel: string, payload: Fields): void => {
      events.push({ ...payload, name: channel.replace('run:', '') } as RunEvent)
    },
    once: (name: string, listener: () => void): void => {
      if (name === 'destroyed') closers.push(listener)
    }
  }
  return {
    id: windowCount,
    events,
    sender,
    close: (): void => {
      isGone = true
      for (const closer of closers) closer()
    }
  }
}

export function quitApp(): void {
  for (const listener of quitListeners) listener()
}

// ── the channels ─────────────────────────────────────────────────────────────

interface LanguageStatus {
  readonly isEnabled: boolean
  readonly path: string | null
  readonly version: string | null
  readonly stopAfterMinutes: number
  readonly candidates: readonly { readonly path: string; readonly version: string }[]
}

export type Status = Readonly<Record<string, LanguageStatus>>

export type Outcome =
  | { readonly kind: 'refused'; readonly reason: string; readonly message?: string }
  | { readonly kind: 'canceled' }
  | {
      readonly kind: 'status'
      readonly status: Status
      readonly notice?: string
      readonly problem?: string
    }
  | {
      readonly kind: 'started'
      readonly runId: string
      readonly version: string | null
      readonly stopAfterMinutes: number
    }

// A request main refuses for its shape never reaches a handler.
async function answerTo(name: string, window: Window | null, request: unknown): Promise<Fields> {
  const listener = listeners.get(name)
  if (!listener) throw new Error(`no handler for ${name}`)
  try {
    return (await listener({ sender: (window ?? openWindow()).sender }, request)) as Fields
  } catch {
    return { ok: false, error: 'bad-request' }
  }
}

function refusalOf(error: unknown): Outcome {
  if (typeof error === 'string') return { kind: 'refused', reason: error }
  const { code, message } = error as { code: string; message?: string }
  return message === undefined
    ? { kind: 'refused', reason: code }
    : { kind: 'refused', reason: code, message }
}

function outcomeOf(answer: Fields): Outcome {
  if (answer['ok'] !== true) return refusalOf(answer['error'])
  const { kind, ...told } = answer['value'] as Fields
  if (kind === 'changed') return { kind: 'status', ...told } as Outcome
  return { kind, ...told } as Outcome
}

async function choice(name: string, request: unknown): Promise<Outcome> {
  const outcome = outcomeOf(await answerTo(name, null, request))
  if (outcome.kind !== 'status') return outcome
  // An absent notice or problem is absent, not undefined.
  return JSON.parse(JSON.stringify(outcome)) as Outcome
}

export async function status(): Promise<Status> {
  const answer = await answerTo('run:status', null, {})
  return answer['value'] as Status
}

export function enable(language: unknown): Promise<Outcome> {
  return choice('run:enable', { language })
}

export function disable(language: unknown): Promise<Outcome> {
  return choice('run:disable', { language })
}

// Shows main's own file picker.
export function browse(language: unknown): Promise<Outcome> {
  return choice('run:change', { language })
}

// Names a program only as a row of what main found.
export function choose(language: unknown, index: unknown): Promise<Outcome> {
  return choice('run:choose', { language, index })
}

export function usePath(language: unknown, path: unknown): Promise<Outcome> {
  return choice('run:usePath', { language, path })
}

export function findAgain(language: unknown): Promise<Outcome> {
  return choice('run:findAgain', { language })
}

export function setStopAfter(language: unknown, minutes: unknown): Promise<Outcome> {
  return choice('run:setStopAfter', { language, minutes })
}

export async function start(window: Window, request: unknown): Promise<Outcome> {
  return outcomeOf(await answerTo('run:start', window, request))
}

export async function stop(window: Window, runId: unknown): Promise<void> {
  await answerTo('run:stop', window, { runId })
}
