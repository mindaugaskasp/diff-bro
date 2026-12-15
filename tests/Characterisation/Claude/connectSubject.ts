// The one file that knows where the pieces that connect a Claude app live. The
// suite beside it was frozen through the conversion; only these bindings moved.
import { dirname } from 'node:path'
import { batchOpenFiles } from '../../../src/Modules/Comparison/Application/batchOpenFiles'
import { bundlePathOf as moduleBundlePathOf } from '../../../src/Modules/Claude/Domain/Setup/bundlePathOf'
import { claudeSetup } from '../../../src/Modules/Claude/Domain/Setup/claudeSetup'
import { codeAddArgs as moduleCodeAddArgs } from '../../../src/Modules/Claude/Domain/Setup/codeAddArgs'
import { codeRemoveArgs as moduleCodeRemoveArgs } from '../../../src/Modules/Claude/Domain/Setup/codeRemoveArgs'
import { entryStatus as moduleEntryStatus } from '../../../src/Modules/Claude/Domain/Setup/entryStatus'
import { mergedDesktopConfig as moduleMergedConfig } from '../../../src/Modules/Claude/Domain/Setup/mergedDesktopConfig'
import { serverEntryOf as moduleServerEntryOf } from '../../../src/Modules/Claude/Domain/Setup/serverEntryOf'
import { ClaudeFilesGateway } from '../../../src/Modules/Claude/Infrastructure/ClaudeFilesGateway'
import { cliCandidates as moduleCliCandidates } from '../../../src/Modules/Claude/Infrastructure/cliCandidates'
import { configTextAt as moduleConfigTextAt } from '../../../src/Modules/Claude/Infrastructure/configTextAt'
import { desktopConfigPath as moduleDesktopConfigPath } from '../../../src/Modules/Claude/Infrastructure/desktopConfigPath'
import { forwardLaunches } from '../../../src/Modules/Claude/Infrastructure/forwardLaunches'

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
  return claudeSetup({ exePath, appPath })
}

export interface Machine {
  readonly home: string
  readonly platform: string
  // Windows' roaming application folder, when the environment names one.
  readonly roaming?: string
}

export function cliCandidates(machine: Machine): string[] {
  return moduleCliCandidates(machine)
}

export function codeAddArgs(setup: Pick<Setup, 'command' | 'args'>): string[] {
  return moduleCodeAddArgs(setup)
}

export function codeRemoveArgs(): string[] {
  return moduleCodeRemoveArgs()
}

export type Entry = Pick<Setup, 'command' | 'args'> | null

// The diffbro server in a Claude config, or null when there is none to trust.
export function serverEntryOf(text: unknown): Entry {
  return moduleServerEntryOf(text)
}

export function entryStatus(entry: Entry, setup: Pick<Setup, 'command' | 'args'>): string {
  return moduleEntryStatus(entry, setup)
}

// Null where Claude Desktop does not ship.
export function desktopConfigPath(machine: Machine): string | null {
  return moduleDesktopConfigPath(machine)
}

const UNREADABLE = { error: 'unreadable-config' }

export type Merged = { readonly text: string } | { readonly error: string }

export function mergedDesktopConfig(
  text: string | null,
  setup: Pick<Setup, 'command' | 'args'>
): Merged {
  const merged = moduleMergedConfig(text, setup)
  return merged === null ? UNREADABLE : { text: merged }
}

export type ConfigText = { readonly text: string | null } | { readonly error: string }

export function configTextAt(path: string): ConfigText {
  const found = moduleConfigTextAt(path)
  return found === 'unreadable' ? UNREADABLE : found
}

// The cap is the module's own; a config one byte over it is refused above.
export const MAX_CONFIG_BYTES: number = 8 * 1024 * 1024

// ── the macOS hand-over ──────────────────────────────────────────────────────

export function bundlePathOf(execPath: string): string | null {
  return moduleBundlePathOf(execPath)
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
  forwardLaunches({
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
    },
    batch: batchOpenFiles as never
  } as never)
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

// What the log shows is the module's own number; the suite counts to it.
export const ACTIVITY_SHOWN = 200

// One call Claude made: when, which tool, and the name of what it touched.
export interface Logged {
  readonly when: number
  readonly tool: string
  readonly touched: string | null
}

const filesAt = (path: string): ClaudeFilesGateway =>
  new ClaudeFilesGateway(() => ({ grant: dirname(path), activity: path }))

export function keepActivity(path: string, logged: Logged): void {
  filesAt(path).logActivity(logged)
}

// Newest first, and trimmed on the way once the file has grown long.
export function activityAt(path: string): Logged[] {
  return filesAt(path).activity()
}

export function clearActivityAt(path: string): void {
  filesAt(path).clearActivity()
}
