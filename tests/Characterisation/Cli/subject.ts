// The one file that knows where the Cli module's pure code lives. The suites
// beside it were frozen through the conversion; only these bindings moved.
import { BODY_ABORT_WORDS } from '../../../src/Modules/Cli/Domain/Draft/bodyAbortWords'
import { bodyFrom as moduleBodyFrom } from '../../../src/Modules/Cli/Domain/Draft/bodyFrom'
import { BODY_SAVE_WORDS } from '../../../src/Modules/Cli/Domain/Draft/bodySaveWords'
import { clipboardSnippetName as moduleClipboardName } from '../../../src/Modules/Cli/Domain/Draft/clipboardSnippetName'
import {
  type CommandEntry,
  COMMANDS as MODULE_COMMANDS
} from '../../../src/Modules/Cli/Domain/Help/commands'
import { completionFor as moduleCompletionFor } from '../../../src/Modules/Cli/Domain/Completion/completionFor'
import type { Draft } from '../../../src/Modules/Cli/Domain/Draft/Draft'
import { draftFrom as moduleDraftFrom } from '../../../src/Modules/Cli/Domain/Draft/draftFrom'
import { handoffText as moduleHandoffText } from '../../../src/Modules/Cli/Domain/Draft/handoffText'
import { indexableNames as moduleIndexableNames } from '../../../src/Modules/Cli/Domain/Completion/indexableNames'
import { launchWords } from '../../../src/Modules/Cli/Domain/Launch/launchWords'
import { matchingNames as moduleMatchingNames } from '../../../src/Modules/Cli/Domain/Completion/matchingNames'
import { minuteStamp } from '../../../src/Modules/Cli/Domain/Draft/minuteStamp'
import { namesFrom as moduleNamesFrom } from '../../../src/Modules/Cli/Domain/Completion/namesFrom'
import { paint as modulePaint } from '../../../src/Modules/Cli/Domain/Terminal/paint'
import { syntaxFor as moduleSyntaxFor } from '../../../src/Modules/Cli/Domain/Draft/syntaxFor'
import { syntaxRows } from '../../../src/Modules/Cli/Domain/Draft/syntaxRows'
import { tabsFullMessage as moduleTabsFull } from '../../../src/Modules/Cli/Domain/Launch/tabsFullMessage'
import type { Term } from '../../../src/Modules/Cli/Domain/Terminal/Term'
import { termOf } from '../../../src/Modules/Cli/Domain/Terminal/termOf'
import { startCli } from '../../../src/Modules/Cli/index'
import { EXPLICIT_LANGUAGES } from '../../../src/Modules/Snippets/Domain/Language/explicitLanguages'
import { createTranslator } from '../../../src/Shared/I18n/createTranslator'

export type { CommandEntry } from '../../../src/Modules/Cli/Domain/Help/commands'
export type { Draft } from '../../../src/Modules/Cli/Domain/Draft/Draft'
export type { Term } from '../../../src/Modules/Cli/Domain/Terminal/Term'

type Fields = Readonly<Record<string, unknown>>

export const translate = createTranslator('en')

// The module as the app starts it, with git's revision grammar reduced to the
// shapes the suite uses and nothing installed anywhere.
const cli = startCli({
  translate,
  splitRevision: (word) => {
    const found = /^(HEAD(?:~\d+)?|v[\d.]+):(.+)$/.exec(word)
    return found ? { revision: found[1] ?? '', relPath: found[2] ?? '' } : null
  },
  syntaxes: EXPLICIT_LANGUAGES,
  shimPlace: () => ({ home: '', platform: 'linux' }),
  isInstallConfirmed: () => Promise.resolve(false)
})

// ── the launch's argv ────────────────────────────────────────────────────────

export const COMMANDS: readonly CommandEntry[] = MODULE_COMMANDS

export function cliWords(argv: unknown): string[] {
  return launchWords(argv)
}

// A parsed launch: the command to route, or why there is none. Both are null
// for a launch that carried no command at all.
export interface Parsed {
  readonly command: Fields | null
  readonly error: string | null
}

export function parseCli(argv: unknown, resolve?: (path: string) => string): Parsed {
  return cli.parse(argv, resolve)
}

export function parseOpenWith(argv: unknown, entryPath?: string | null): Fields | null {
  return cli.openWith(argv, entryPath)
}

export function cliUsage(): string {
  return cli.usage()
}

export function helpText(topic?: string): { readonly text: string; readonly ok: boolean } {
  const help = cli.help(topic)
  return { text: help.text, ok: help.isKnown }
}

// ── names to complete against ────────────────────────────────────────────────

export function indexableNames(entries: unknown): string[] {
  return moduleIndexableNames(entries)
}

export function matchingNames(typed: unknown, names: unknown): string[] {
  return moduleMatchingNames(typed, names)
}

export function completionFor(typed: unknown, names: unknown): string {
  return moduleCompletionFor(typed, names)
}

// The names in a snippets store file, as read off disk.
export function namesFrom(raw: string | null): string[] {
  return moduleNamesFrom(raw)
}

// What readline is handed for a line: the hits, and the line they complete.
export function completeLine(names: readonly string[], line: string): [string[], string] {
  return [moduleMatchingNames(line, names), line]
}

// ── the conversation's pure parts ────────────────────────────────────────────

export const SYNTAXES = EXPLICIT_LANGUAGES
export const BODY_SAVE = BODY_SAVE_WORDS
export const BODY_ABORT = BODY_ABORT_WORDS

// A number is read as a row only at the prompt that printed the rows.
export function syntaxFor(answer: unknown, isNumbered?: boolean): string {
  return moduleSyntaxFor(answer, SYNTAXES, isNumbered)
}

export function bodyFrom(lines: readonly (string | null)[]): {
  readonly content: string
  readonly isCancelled: boolean
} {
  return moduleBodyFrom(lines)
}

export function cliSnippetName(now: Date): string {
  return translate('cliPrompt.cliSnippetName', { stamp: minuteStamp(now) })
}

export interface Answers {
  readonly name?: unknown
  readonly syntax?: unknown
  readonly content?: unknown
  readonly tags?: unknown
  readonly isNumbered?: boolean
  readonly now?: Date
}

export function draftFrom(answers: Answers): Draft | null {
  return moduleDraftFrom(answers, { syntaxes: SYNTAXES, translate })
}

// ── what the terminal sees ───────────────────────────────────────────────────

export function termFrom(
  env: Readonly<Record<string, string | undefined>>,
  stream: { readonly isTTY?: boolean; readonly columns?: number }
): Term {
  return termOf(env, stream)
}

export function paint(name: string, text: string, term: Term): string {
  return modulePaint(name, text, term)
}

export function syntaxHelp(names: readonly string[], width: number, term: Term): string[] {
  return syntaxRows(names, { ...term, width })
}

export function handoffText(draft: Draft, term: Term): string {
  return moduleHandoffText(draft, { term, translate })
}

// ── text built elsewhere for a launch ────────────────────────────────────────

export function shQuote(text: unknown): string {
  return cli.shQuote(text)
}

export function tabsFullMessage(files: unknown, max: number): string {
  return moduleTabsFull(files, max)
}

export function clipboardSnippetName(moment: Date): string {
  return moduleClipboardName(moment)
}
