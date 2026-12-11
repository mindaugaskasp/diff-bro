// The one file that knows where the Cli module's code that touches a terminal
// or a disk lives. The suites beside it are frozen through the conversion; only
// these bindings move.
import { vi } from 'vitest'
import { type Draft, type Term, legacyTerm } from './subject'

vi.mock('electron', () => ({ app: { ['getLocale']: (): string => 'en' } }))

const legacyDraft = await import('../../../src/main/cliDraft.js')
const legacyIo = await import('../../../src/main/cliIo.js')
const legacyPrompt = await import('../../../src/main/cliPrompt.js')
const legacyShim = await import('../../../src/main/cliShim.js')

function ask(subject: unknown, ...given: readonly unknown[]): unknown {
  return (subject as (...passed: readonly unknown[]) => unknown)(...given)
}

type Fields = Readonly<Record<string, unknown>>

// ── the conversation ─────────────────────────────────────────────────────────

export interface Flags {
  readonly name?: string
  readonly syntax?: string
  readonly tag?: string[]
}

// A reader at a terminal, or a pipe: what it answers, and what it was shown.
export interface Reader {
  readonly isTerminal: boolean
  readonly hasNames: boolean
  // One per question, in order; null is end of input or Ctrl+C.
  readonly answers: (string | null)[]
  // The whole of stdin, for a pipe.
  readonly piped: string
  readonly term: Term
  readonly questions: { text: string; isCompleting: boolean }[]
  readonly shown: string[]
  readonly closings: string[]
}

export function readerWith(given: Partial<Reader> = {}): Reader {
  return {
    isTerminal: true,
    hasNames: false,
    answers: [],
    piped: '',
    term: { isColoured: false, width: 80 },
    questions: [],
    shown: [],
    closings: [],
    ...given
  }
}

export async function promptSnippet(flags: Flags, reader: Reader): Promise<Draft | null> {
  const legacyReader = {
    isTty: reader.isTerminal,
    hasNames: (): boolean => reader.hasNames,
    ask: (text: string, options?: Fields): Promise<string | null> => {
      reader.questions.push({ text, isCompleting: options?.['completes'] === true })
      return Promise.resolve(reader.answers.shift() ?? null)
    },
    ['readAll']: (): Promise<string> => Promise.resolve(reader.piped),
    ['write']: (text: string): void => {
      reader.shown.push(text)
    },
    close: (): void => {
      reader.closings.push('closed')
    },
    term: legacyTerm(reader.term)
  }
  return (await ask(legacyPrompt.promptSnippet, flags, legacyReader)) as Draft | null
}

// ── a real terminal ──────────────────────────────────────────────────────────

export interface TerminalIo {
  readonly isTerminal: boolean
  readonly hasNames: () => boolean
  readonly ask: (question: string, isCompleting?: boolean) => Promise<string | null>
  readonly wholeInput: () => Promise<string>
  readonly show: (text: string) => void
  readonly close: () => void
  readonly term: Term
}

export function terminalIo(streams: {
  readonly names?: () => string[]
  readonly input: unknown
  readonly output: unknown
}): TerminalIo {
  const legacyReader = ask(legacyIo.defaultIo, streams) as Fields
  const term = legacyReader['term'] as Fields
  const call = (name: string, ...given: unknown[]): unknown =>
    (legacyReader[name] as (...passed: unknown[]) => unknown)(...given)
  return {
    isTerminal: legacyReader['isTty'] === true,
    hasNames: () => call('hasNames') as boolean,
    ask: (question, isCompleting) =>
      call('ask', question, isCompleting === true ? { completes: true } : undefined) as Promise<
        string | null
      >,
    wholeInput: () => call('readAll') as Promise<string>,
    show: (text): void => {
      call('write', text)
    },
    close: (): void => {
      call('close')
    },
    term: { isColoured: term['colour'] === true, width: Number(term['width']) }
  }
}

// ── the draft on its way to the running app ──────────────────────────────────

// Stages a draft in the temp directory and answers with the path to tell the app.
export function stageDraft(draft: unknown): string {
  return ask(legacyDraft.writeDraftFile, draft) as string
}

// Takes the draft a path names, and removes the file. The path came from
// another process.
export function takeDraft(path: unknown): Draft | null {
  return ask(legacyDraft.readDraftFile, path) as Draft | null
}

export function discardDraft(path: unknown): void {
  ask(legacyDraft.discardDraftFile, path)
}

export function sweepDrafts(now: number): void {
  ask(legacyDraft.sweepDraftFiles, now)
}

// ── the shim on PATH ─────────────────────────────────────────────────────────

export interface Where {
  readonly home: string
  readonly platform?: string
  readonly localAppFolder?: string
  readonly exePath?: string
  readonly entryPath?: string | null
}

function legacyWhere(where: Where): Fields {
  const { localAppFolder, ...rest } = where
  return { ...rest, ['localAppData']: localAppFolder }
}

export const SHIM_NAME: string = legacyShim.SHIM_NAME

export function shimTarget(where: Where): string {
  return ask(legacyShim.shimTarget, legacyWhere(where)) as string
}

export function shimScript(exePath: string, platform: string, entryPath?: string | null): string {
  return ask(legacyShim.shimScript, exePath, platform, entryPath ?? null) as string
}

export function isOnPath(target: string, pathEnv?: string): boolean {
  return ask(legacyShim.onPath, target, pathEnv) as boolean
}

export interface ShimStatus {
  readonly isInstalled: boolean
  readonly target: string
  readonly isOnPath: boolean
  readonly isStale: boolean
}

export function shimStatus(where: Where): ShimStatus {
  const status = ask(legacyShim.shimStatus, legacyWhere(where)) as Fields
  return {
    isInstalled: status['installed'] === true,
    target: String(status['target']),
    isOnPath: status['onPath'] === true,
    isStale: status['stale'] === true
  }
}

export type Installed =
  | { readonly kind: 'installed'; readonly target: string }
  | { readonly kind: 'refused'; readonly target: string; readonly reason: string }

export function installShim(where: Where): Installed {
  const answer = ask(legacyShim.installShim, legacyWhere(where)) as Fields
  return answer['ok'] === true
    ? { kind: 'installed', target: String(answer['target']) }
    : { kind: 'refused', target: String(answer['target']), reason: String(answer['error']) }
}

export type Removed =
  { readonly kind: 'removed' } | { readonly kind: 'refused'; readonly reason: string }

export function removeShim(where: Where): Removed {
  const answer = ask(legacyShim.removeShim, legacyWhere(where)) as Fields
  return answer['ok'] === true
    ? { kind: 'removed' }
    : { kind: 'refused', reason: String(answer['error']) }
}
