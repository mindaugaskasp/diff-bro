// The one file that knows how the Runner's channels are served. The suite
// beside it is frozen through the conversion; only these bindings move.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { vi } from 'vitest'

type Fields = Readonly<Record<string, unknown>>
type Listener = (event: unknown, ...given: unknown[]) => unknown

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
  app: {
    ['getPath']: (): string => directory,
    ['getLocale']: (): string => 'en',
    on: (name: string, listener: () => void): void => {
      if (name === 'will-quit') quitListeners.push(listener)
    }
  },
  ipcMain: {
    handle: (name: string, listener: Listener): void => {
      listeners.set(name, listener)
    }
  },
  ['BrowserWindow']: { fromWebContents: (): undefined => undefined },
  dialog: {
    showMessageBox: (_parent: unknown, options: Fields): Promise<{ response: number }> => {
      dialogs.questions.push({
        message: String(options['message']),
        detail: String(options['detail']),
        buttons: options['buttons'] as string[]
      })
      dialogs.whileAsked?.()
      return Promise.resolve({ response: dialogs.answers.shift() === true ? 1 : 0 })
    },
    showOpenDialog: (_parent: unknown, options: Fields): Promise<Fields> => {
      dialogs.pickTitles.push(String(options['title']))
      const picked = dialogs.picks.shift() ?? null
      return Promise.resolve({
        canceled: picked === null,
        filePaths: picked === null ? [] : [picked]
      })
    }
  }
}))

vi.mock('../../../src/main/appData.js', () => ({
  ['readSnippetStore']: (): string | null => storeText
}))

const { registerRunnerIpc } = await import('../../../src/main/runner.js')
registerRunnerIpc()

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

export interface RunEvent {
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

export interface LanguageStatus {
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

function statusOf(raw: unknown): Status {
  return Object.fromEntries(
    Object.entries(raw as Record<string, Fields>).map(([language, kept]) => {
      const { enabled, ...shown } = kept
      return [language, { ...shown, isEnabled: enabled === true }]
    })
  ) as Status
}

function optional(key: string, found: unknown): Fields {
  return found === undefined ? {} : { [key]: found }
}

function outcomeOf(reply: unknown): Outcome {
  const answer = (reply ?? {}) as Fields
  if (answer['ok'] === true) {
    return {
      kind: 'status',
      status: statusOf(answer['status']),
      ...optional('notice', answer['notice']),
      ...optional('problem', answer['error'])
    }
  }
  if (typeof answer['runId'] === 'string') return { kind: 'started', ...answer } as Outcome
  if (answer['canceled'] === true) return { kind: 'canceled' }
  return {
    kind: 'refused',
    reason: String(answer['error']),
    ...optional('message', answer['message'])
  }
}

function invoke(name: string, window: Window | null, ...given: unknown[]): Promise<unknown> {
  const listener = listeners.get(name)
  if (!listener) throw new Error(`no handler for ${name}`)
  return Promise.resolve(listener({ sender: (window ?? openWindow()).sender }, ...given))
}

export async function status(): Promise<Status> {
  return statusOf(await invoke('run:status', null))
}

export async function enable(language: unknown): Promise<Outcome> {
  return outcomeOf(await invoke('run:enable', null, language))
}

export async function disable(language: unknown): Promise<Outcome> {
  return outcomeOf(await invoke('run:disable', null, language))
}

// Shows main's own file picker.
export async function browse(language: unknown): Promise<Outcome> {
  return outcomeOf(await invoke('run:change', null, language))
}

// Names a program only as a row of what main found.
export async function choose(language: unknown, index: unknown): Promise<Outcome> {
  return outcomeOf(await invoke('run:choose', null, language, index))
}

export async function usePath(language: unknown, path: unknown): Promise<Outcome> {
  return outcomeOf(await invoke('run:usePath', null, language, path))
}

export async function findAgain(language: unknown): Promise<Outcome> {
  return outcomeOf(await invoke('run:findAgain', null, language))
}

export async function setStopAfter(language: unknown, minutes: unknown): Promise<Outcome> {
  return outcomeOf(await invoke('run:setStopAfter', null, language, minutes))
}

export async function start(window: Window, request: unknown): Promise<Outcome> {
  return outcomeOf(await invoke('run:start', window, request))
}

export async function stop(window: Window, runId: unknown): Promise<void> {
  await invoke('run:stop', window, runId)
}
