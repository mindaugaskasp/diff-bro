import type { Route } from '../../Shared/Ipc/route'
import { SnippetPromptService } from './Application/SnippetPromptService'
import type { Command } from './Domain/Launch/Command'
import type { Draft } from './Domain/Draft/Draft'
import { handoffText } from './Domain/Draft/handoffText'
import { type Help, helpText } from './Domain/Help/helpText'
import { namesFrom } from './Domain/Completion/namesFrom'
import { openWithOf } from './Domain/Launch/openWithOf'
import { ownFileOf } from './Domain/Launch/ownFileOf'
import { parseLaunch } from './Domain/Launch/parseLaunch'
import { shQuote } from '../../Shared/Kernel/shQuote'
import { termOf } from './Domain/Terminal/termOf'
import type { Translate } from './Domain/Launch/Translate'
import { usageText } from './Domain/Help/usageText'
import { discardDraft } from './Infrastructure/discardDraft'
import { installShimRoute } from './Infrastructure/installShimRoute'
import { removeShimRoute } from './Infrastructure/removeShimRoute'
import { ShimGateway } from './Infrastructure/ShimGateway'
import { shimStatusRoute } from './Infrastructure/shimStatusRoute'
import { stageDraft } from './Infrastructure/stageDraft'
import { sweepDrafts } from './Infrastructure/sweepDrafts'
import { takeDraft } from './Infrastructure/takeDraft'
import { TerminalReaderGateway } from './Infrastructure/TerminalReaderGateway'
import type { Launch } from './Domain/Launch/Launch'
import type { Revision } from './Domain/Launch/Revision'
import type { SnippetFlags } from './Domain/Launch/SnippetFlags'
import type { ShimPlace } from './Infrastructure/ShimPlace'

export interface CliPorts {
  readonly translate: Translate
  // The revision:path pair a word names, or null for an ordinary path.
  readonly splitRevision: (word: string) => Revision | null
  // The syntaxes the editor offers, in its order.
  readonly syntaxes: readonly string[]
  readonly shimPlace: () => ShimPlace
  // Asked in main, of the user, before anything is put on PATH.
  readonly isInstallConfirmed: () => Promise<boolean>
}

// What the legacy main process asks of the terminal command. It is started
// before the app is ready: help and a malformed command answer in the terminal
// and exit before any window exists.
export interface CliModule {
  readonly routes: Route[]
  readonly parse: (argv: unknown, resolve?: (path: string) => string) => Launch
  readonly openWith: (argv: unknown, entryPath?: string | null) => Command | null
  // A sealed diff or a public key among opened files, which has a flow of its own.
  readonly ownFile: (files: readonly string[]) => Command | null
  readonly usage: () => string
  readonly help: (topic?: string | null) => Help
  // Asks in this process's terminal. The store text is asked for late: only
  // the name question needs it.
  readonly askForDraft: (
    flags: SnippetFlags,
    storeText: () => string | null
  ) => Promise<Draft | null>
  // What to print once a draft is away.
  readonly handoffLine: (draft: Draft) => string
  // A draft crosses to the running app as a file; only its path travels.
  readonly stageDraft: (draft: unknown) => string
  readonly takeDraft: (path: unknown) => Draft | null
  readonly discardDraft: (path: unknown) => void
  readonly sweepDrafts: (now?: number) => void
  readonly shQuote: (text: unknown) => string
}

const asGiven = (path: string): string => path

function promptService(ports: CliPorts, storeText: () => string | null): SnippetPromptService {
  const reader = new TerminalReaderGateway({
    names: (): string[] => namesFrom(storeText()),
    input: process.stdin,
    output: process.stderr,
    environment: process.env
  })
  return new SnippetPromptService(reader, ports)
}

export function startCli(ports: CliPorts): CliModule {
  const { translate, splitRevision } = ports
  const shim = new ShimGateway(ports.shimPlace)
  return {
    routes: [
      shimStatusRoute(shim),
      installShimRoute(shim, ports.isInstallConfirmed),
      removeShimRoute(shim)
    ],
    parse: (argv, resolve = asGiven) => parseLaunch(argv, { resolve, splitRevision, translate }),
    openWith: openWithOf,
    ownFile: ownFileOf,
    usage: () => usageText(translate),
    help: (topic) => helpText(topic, translate),
    askForDraft: (flags, storeText) => promptService(ports, storeText).draft(flags),
    // Judged by stdout, where it is written: judged by stderr, a redirect from
    // a terminal put escape codes in the file.
    handoffLine: (draft) =>
      handoffText(draft, { term: termOf(process.env, process.stdout), translate }),
    stageDraft,
    takeDraft,
    discardDraft,
    sweepDrafts,
    shQuote
  }
}
