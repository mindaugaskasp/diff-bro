// The one file that knows where the Cli module's pure code lives. The suites
// beside it are frozen through the conversion; only these bindings move.
import { vi } from 'vitest'

vi.mock('electron', () => ({ app: { ['getLocale']: (): string => 'en' } }))

const legacyCli = await import('../../../src/main/cli.js')
const legacyNames = await import('../../../src/main/cliNames.js')
const legacyPrompt = await import('../../../src/main/cliPrompt.js')
const legacyTerminal = await import('../../../src/main/cliTerm.js')
const legacyQuote = await import('../../../src/main/shellQuote.js')
const legacyText = await import('../../../src/renderer/src/utils/cliCommand.js')
const legacyCommands = await import('../../../src/shared-legacy/cliCommands.js')
const legacyComplete = await import('../../../src/shared-legacy/nameComplete.js')

function ask(subject: unknown, ...given: readonly unknown[]): unknown {
  return (subject as (...passed: readonly unknown[]) => unknown)(...given)
}

type Fields = Readonly<Record<string, unknown>>

// ── the launch's argv ────────────────────────────────────────────────────────

export interface CommandEntry {
  readonly topic: string
  readonly usage: string
  readonly summaryKey: string
  readonly detailKey: string
}

export const COMMANDS = legacyCommands.COMMANDS as readonly CommandEntry[]

export function cliWords(argv: unknown): string[] {
  return ask(legacyCli.cliWords, argv) as string[]
}

// A parsed launch: the command to route, or why there is none. Both are null
// for a launch that carried no command at all.
export interface Parsed {
  readonly command: Fields | null
  readonly error: string | null
}

export function parseCli(argv: unknown, resolve?: (path: string) => string): Parsed {
  return ask(legacyCli.parseCli, argv, resolve) as Parsed
}

export function parseOpenWith(argv: unknown, entryPath?: string | null): Fields | null {
  return ask(legacyCli.parseOpenWith, argv, { entryPath }) as Fields | null
}

export function cliUsage(): string {
  return ask(legacyCli.cliUsage) as string
}

export function helpText(topic?: string): { readonly text: string; readonly ok: boolean } {
  return ask(legacyCli.helpText, topic) as { text: string; ok: boolean }
}

// ── names to complete against ────────────────────────────────────────────────

export function indexableNames(entries: unknown): string[] {
  return ask(legacyComplete.indexableNames, entries) as string[]
}

export function matchingNames(typed: unknown, names: unknown): string[] {
  return ask(legacyComplete.matchingNames, typed, names) as string[]
}

export function completionFor(typed: unknown, names: unknown): string {
  return ask(legacyComplete.completionFor, typed, names) as string
}

// The names in a snippets store file, as read off disk.
export function namesFrom(raw: string | null): string[] {
  return ask(legacyNames.namesFrom, raw) as string[]
}

// What readline is handed for a line: the hits, and the line they complete.
export function completeLine(names: readonly string[], line: string): [string[], string] {
  const completer = ask(legacyNames.nameCompleter, names)
  return ask(completer, line) as [string[], string]
}

// ── the conversation's pure parts ────────────────────────────────────────────

export const SYNTAXES = legacyPrompt.SYNTAXES as readonly string[]
export const BODY_SAVE = legacyPrompt.BODY_SAVE as readonly string[]
export const BODY_ABORT = legacyPrompt.BODY_ABORT as readonly string[]

// A number is read as a row only at the prompt that printed the rows.
export function syntaxFor(answer: unknown, isNumbered?: boolean): string {
  return isNumbered === undefined
    ? (ask(legacyPrompt.syntaxFor, answer) as string)
    : (ask(legacyPrompt.syntaxFor, answer, { numbered: isNumbered }) as string)
}

export function bodyFrom(lines: readonly (string | null)[]): {
  readonly content: string
  readonly isCancelled: boolean
} {
  const body = ask(legacyPrompt.bodyFrom, lines) as Fields
  return { content: String(body['content']), isCancelled: body['cancelled'] === true }
}

export function cliSnippetName(now: Date): string {
  return ask(legacyPrompt.cliSnippetName, now) as string
}

export interface Answers {
  readonly name?: unknown
  readonly syntax?: unknown
  readonly content?: unknown
  readonly tags?: unknown
  readonly isNumbered?: boolean
  readonly now?: Date
}

export interface Draft {
  readonly name: string
  readonly language: string
  readonly content: string
  readonly tags: string[]
}

export function draftFrom(answers: Answers): Draft | null {
  const { isNumbered, ...rest } = answers
  return ask(legacyPrompt.draftFrom, { ...rest, numbered: isNumbered }) as Draft | null
}

// ── what the terminal sees ───────────────────────────────────────────────────

export interface Term {
  readonly isColoured: boolean
  readonly width: number
}

// The legacy shape of a terminal's abilities.
export function legacyTerm(term: Term): Fields {
  return { colour: term.isColoured, width: term.width }
}

export function termFrom(
  env: Readonly<Record<string, string | undefined>>,
  stream: { readonly isTTY?: boolean; readonly columns?: number }
): Term {
  const term = ask(legacyTerminal.termFrom, env, stream) as Fields
  return { isColoured: term['colour'] === true, width: Number(term['width']) }
}

export function paint(name: string, text: string, term: Term): string {
  return ask(legacyTerminal.paint, name, text, legacyTerm(term)) as string
}

export function syntaxHelp(names: readonly string[], width: number, term: Term): string[] {
  return ask(legacyTerminal.syntaxHelp, names, width, legacyTerm(term)) as string[]
}

export function handoffText(draft: Draft, term: Term): string {
  return ask(legacyTerminal.handoffText, draft, legacyTerm(term)) as string
}

// ── text built elsewhere for a launch ────────────────────────────────────────

export function shQuote(text: unknown): string {
  return ask(legacyQuote.shQuote, text) as string
}

export function tabsFullMessage(files: unknown, max: number): string {
  return ask(legacyText.tabsFullMessage, files, max) as string
}

export function clipboardSnippetName(moment: Date): string {
  return ask(legacyText.clipboardSnippetName, moment) as string
}
