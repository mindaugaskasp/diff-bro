// The one file that knows where the Cli module's code that touches a terminal
// or a disk lives. The suites beside it were frozen through the conversion;
// only these bindings moved.
import type { Reader as ModuleReader } from '../../../src/Modules/Cli/Application/Ports/Reader'
import { SnippetPromptService } from '../../../src/Modules/Cli/Application/SnippetPromptService'
import { SHIM_NAME as MODULE_SHIM_NAME } from '../../../src/Modules/Cli/Domain/Shim/shimName'
import { shimScript as moduleShimScript } from '../../../src/Modules/Cli/Domain/Shim/shimScript'
import { discardDraft as moduleDiscardDraft } from '../../../src/Modules/Cli/Infrastructure/discardDraft'
import { isOnPath as moduleIsOnPath } from '../../../src/Modules/Cli/Infrastructure/isOnPath'
import { ShimGateway } from '../../../src/Modules/Cli/Infrastructure/ShimGateway'
import { shimTarget as moduleShimTarget } from '../../../src/Modules/Cli/Infrastructure/shimTarget'
import { stageDraft as moduleStageDraft } from '../../../src/Modules/Cli/Infrastructure/stageDraft'
import { sweepDrafts as moduleSweepDrafts } from '../../../src/Modules/Cli/Infrastructure/sweepDrafts'
import { takeDraft as moduleTakeDraft } from '../../../src/Modules/Cli/Infrastructure/takeDraft'
import { TerminalReaderGateway } from '../../../src/Modules/Cli/Infrastructure/TerminalReaderGateway'
import { type Draft, SYNTAXES, type Term, translate } from './subject'
import type { Streams } from '../../../src/Modules/Cli/Infrastructure/Streams'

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
  const scripted: ModuleReader = {
    isTerminal: reader.isTerminal,
    term: reader.term,
    hasNames: () => reader.hasNames,
    ask: (text, isCompleting) => {
      reader.questions.push({ text, isCompleting: isCompleting === true })
      return Promise.resolve(reader.answers.shift() ?? null)
    },
    wholeInput: () => Promise.resolve(reader.piped),
    show: (text): void => {
      reader.shown.push(text)
    },
    close: (): void => {
      reader.closings.push('closed')
    }
  }
  return new SnippetPromptService(scripted, { syntaxes: SYNTAXES, translate }).draft(flags)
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
  const reader = new TerminalReaderGateway({
    names: streams.names ?? ((): string[] => []),
    input: streams.input as Streams['input'],
    output: streams.output as Streams['output'],
    environment: process.env
  })
  return {
    isTerminal: reader.isTerminal,
    hasNames: () => reader.hasNames(),
    ask: (question, isCompleting) => reader.ask(question, isCompleting),
    wholeInput: () => reader.wholeInput(),
    show: (text): void => {
      reader.show(text)
    },
    close: (): void => {
      reader.close()
    },
    term: reader.term
  }
}

// ── the draft on its way to the running app ──────────────────────────────────

// Stages a draft in the temp directory and answers with the path to tell the app.
export function stageDraft(draft: unknown): string {
  return moduleStageDraft(draft)
}

// Takes the draft a path names, and removes the file. The path came from
// another process.
export function takeDraft(path: unknown): Draft | null {
  return moduleTakeDraft(path)
}

export function discardDraft(path: unknown): void {
  moduleDiscardDraft(path)
}

export function sweepDrafts(now: number): void {
  moduleSweepDrafts(now)
}

// ── the shim on PATH ─────────────────────────────────────────────────────────

export interface Where {
  readonly home: string
  readonly platform?: string
  readonly localAppFolder?: string
  readonly exePath?: string
  readonly entryPath?: string | null
}

type Place = ReturnType<ConstructorParameters<typeof ShimGateway>[0]>

function placeOf(where: Where): Place {
  return { ...where, platform: where.platform ?? process.platform }
}

export const SHIM_NAME: string = MODULE_SHIM_NAME

export function shimTarget(where: Where): string {
  return moduleShimTarget(placeOf(where))
}

export function shimScript(exePath: string, platform: string, entryPath?: string | null): string {
  return moduleShimScript({ exePath, platform, entryPath })
}

export function isOnPath(target: string, pathEnv?: string): boolean {
  return moduleIsOnPath(target, pathEnv)
}

export interface ShimStatus {
  readonly isInstalled: boolean
  readonly target: string
  readonly isOnPath: boolean
  readonly isStale: boolean
}

export function shimStatus(where: Where): ShimStatus {
  return new ShimGateway(() => placeOf(where)).status()
}

// A refusal used to carry its sentence; it is a code now, and the pane words it.
const REASONS: Readonly<Record<string, string>> = {
  'foreign-file': 'A different diffbro exists there.',
  'write-failed': 'write-failed'
}

export type Installed =
  | { readonly kind: 'installed'; readonly target: string }
  | { readonly kind: 'refused'; readonly target: string; readonly reason: string }

export function installShim(where: Where): Installed {
  const installed = new ShimGateway(() => placeOf(where)).install()
  return installed.ok
    ? { kind: 'installed', target: installed.value }
    : { kind: 'refused', target: shimTarget(where), reason: REASONS[installed.error] ?? '' }
}

export type Removed =
  { readonly kind: 'removed' } | { readonly kind: 'refused'; readonly reason: string }

export function removeShim(where: Where): Removed {
  const removed = new ShimGateway(() => placeOf(where)).remove()
  return removed.ok
    ? { kind: 'removed' }
    : { kind: 'refused', reason: REASONS[removed.error] ?? '' }
}
