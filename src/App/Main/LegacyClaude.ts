// An answer of the legacy main process, whose shape is its own.
type LegacyAnswer = unknown

type Environment = Readonly<Record<string, string | undefined>>

// What src/main/claude.js lends: the profile, the vault key,
// Electron's question over the asking window, and the user's machine.
export interface LegacyClaude {
  readonly profile: () => string
  readonly vaultKey: () => Promise<Uint8Array | null>
  readonly showMessageBox: (event: unknown, options: object) => Promise<LegacyAnswer>
  readonly launch: () => { exePath: string; appPath: string | null }
  readonly announceInbox: () => void
  // Makes the folder and tells of every change in it.
  readonly watchFolder: (directory: string, onChange: () => void) => void
  readonly homedir: () => string
  readonly platform: string
  readonly environment: () => Environment
  readonly runProgram: (file: string, args: string[], options: object) => Promise<unknown>
}

// What src/main/mcp.js lends the server: the library on disk and how it opens.
export interface LegacyClaudeServer {
  readonly profile: () => string
  // The vault key, or null while the app has not made one.
  readonly key: () => Uint8Array | null
  readonly snippetsText: () => string | null
  readonly vaultText: () => string | null
  readonly diffLines: (left: string, right: string) => LegacyAnswer
  readonly toUnifiedDiff: (left: string, right: string, labels?: object) => LegacyAnswer
  readonly languages: readonly string[]
  readonly maxTagDepth: number
  readonly isTagTooDeep: (tag: string) => boolean
  readonly version: string
  readonly now: () => number
}
