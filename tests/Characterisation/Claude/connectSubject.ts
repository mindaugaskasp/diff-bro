// The one file that knows where the pieces that connect a Claude app live. The
// suite beside it is frozen through the conversion; only these bindings move.
import * as legacyConnect from '../../../src/main/claudeConnectCore.js'
import * as legacyFiles from '../../../src/main/claudeFiles.js'
import { claudeSetup } from '../../../src/main/claudeSetup.js'
import * as legacyHandover from '../../../src/main/mcpHandover.js'

function ask(subject: unknown, ...given: readonly unknown[]): unknown {
  return (subject as (...passed: readonly unknown[]) => unknown)(...given)
}

// How a Claude app is told to start the server.
export interface Setup {
  readonly command: string
  readonly args: string[]
  // The line to paste for Claude Code, and the block for Claude Desktop.
  readonly cli: string
  readonly desktopJson: string
}

// The app directory is given for an unpackaged run only.
export function setupFor(exePath: string, appPath: string | null): Setup {
  return ask(claudeSetup, { exePath, appPath }) as Setup
}

export interface Machine {
  readonly home: string
  readonly platform: string
  // Windows' roaming application folder, when the environment names one.
  readonly roaming?: string
}

export function cliCandidates(machine: Machine): string[] {
  return ask(legacyConnect.claudeCliCandidates, machine) as string[]
}

export function codeAddArgs(setup: Pick<Setup, 'command' | 'args'>): string[] {
  return ask(legacyConnect.codeAddArgs, setup) as string[]
}

export function codeRemoveArgs(): string[] {
  return ask(legacyConnect.codeRemoveArgs) as string[]
}

export type Entry = Pick<Setup, 'command' | 'args'> | null

// The diffbro server in a Claude config, or null when there is none to trust.
export function serverEntryOf(text: unknown): Entry {
  return ask(legacyConnect.serverEntryOf, text) as Entry
}

export function entryStatus(entry: Entry, setup: Pick<Setup, 'command' | 'args'>): string {
  return ask(legacyConnect.entryStatus, entry, setup) as string
}

// Null where Claude Desktop does not ship.
export function desktopConfigPath(machine: Machine): string | null {
  const { roaming, ...others } = machine
  return ask(legacyConnect.desktopConfigPath, { ...others, ['appData']: roaming }) as string | null
}

export type Merged = { readonly text: string } | { readonly error: string }

export function mergedDesktopConfig(
  text: string | null,
  setup: Pick<Setup, 'command' | 'args'>
): Merged {
  return ask(legacyConnect.mergedDesktopConfig, text, setup) as Merged
}

export type ConfigText = { readonly text: string | null } | { readonly error: string }

export function configTextAt(path: string): ConfigText {
  return ask(legacyConnect.readConfigText, path) as ConfigText
}

export const MAX_CONFIG_BYTES: number = legacyConnect.MAX_CONFIG_BYTES

// ── the macOS hand-over ──────────────────────────────────────────────────────

export function bundlePathOf(execPath: string): string | null {
  return ask(legacyHandover.bundlePathOf, execPath) as string | null
}

export interface Launches {
  // Every program the server started, with its arguments.
  readonly started: [string, string[]][]
  readonly dockHides: number
  // macOS re-opening the process, and handing it a file.
  readonly activate: () => void
  readonly openFile: (path: string) => { readonly isDefaultPrevented: boolean }
}

// The window-less server, re-opened by macOS as if it were the app.
export function forwardedLaunches(execPath: string): Launches {
  const listeners = new Map<string, (...given: unknown[]) => void>()
  const started: [string, string[]][] = []
  const seen = { dockHides: 0 }
  ask(legacyHandover.forwardLaunchesToGui, {
    app: {
      on: (name: string, listener: (...given: unknown[]) => void): void => {
        listeners.set(name, listener)
      },
      dock: {
        hide: (): void => {
          seen.dockHides += 1
        }
      }
    },
    execPath,
    launch: (file: string, args: string[]): void => {
      started.push([file, args])
    }
  })
  return {
    started,
    get dockHides(): number {
      return seen.dockHides
    },
    activate: (): void => {
      listeners.get('activate')?.()
    },
    openFile: (path): { isDefaultPrevented: boolean } => {
      const event = { isDefaultPrevented: false }
      listeners.get('open-file')?.(
        {
          preventDefault: (): void => {
            event.isDefaultPrevented = true
          }
        },
        path
      )
      return event
    }
  }
}

// ── the activity log ─────────────────────────────────────────────────────────

export const ACTIVITY_SHOWN = legacyFiles.ACTIVITY_SHOWN as number

// One call Claude made: when, which tool, and the name of what it touched.
export interface Logged {
  readonly when: number
  readonly tool: string
  readonly touched: string | null
}

export function keepActivity(path: string, { when, tool, touched }: Logged): void {
  ask(legacyFiles.appendActivity, path, { ['at']: when, tool, ['item']: touched })
}

// Newest first, and trimmed on the way once the file has grown long.
export function activityAt(path: string): Logged[] {
  const entries = ask(legacyFiles.readActivity, path) as Readonly<Record<string, unknown>>[]
  return entries.map((entry) => ({
    when: Number(entry['at']),
    tool: String(entry['tool']),
    touched: typeof entry['item'] === 'string' ? entry['item'] : null
  }))
}

export function clearActivityAt(path: string): void {
  ask(legacyFiles.clearActivity, path)
}
