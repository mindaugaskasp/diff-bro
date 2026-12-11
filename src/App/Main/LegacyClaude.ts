// An answer of the legacy main process, whose shape is its own.
type LegacyAnswer = unknown

// src/main/inboxStore.js, under its own names. It stays with the vault it seals under.
export interface LegacyInbox {
  readonly ['writeProposal']: (directory: string, key: Uint8Array, proposal: object) => LegacyAnswer
  readonly ['listProposals']: (directory: string, key: Uint8Array, now: number) => LegacyAnswer
  readonly ['readProposal']: (
    ...asked: [directory: string, key: Uint8Array, id: string, now: number]
  ) => LegacyAnswer
  readonly ['discardProposal']: (directory: string, id: string) => boolean
  readonly ['proposalSummary']: (proposal: object) => LegacyAnswer
}

type Environment = Readonly<Record<string, string | undefined>>

// What src/main/claude.js lends: the profile, the vault key, the inbox,
// Electron's question over the asking window, and the user's machine.
export interface LegacyClaude {
  readonly profile: () => string
  readonly vaultKey: () => Promise<Uint8Array | null>
  readonly inbox: LegacyInbox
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
  readonly inbox: LegacyInbox
  readonly snippetsText: () => string | null
  readonly vaultText: () => string | null
  readonly vaultDecrypt: (key: Uint8Array, box: object, aad: string) => string | null
  readonly snippetAad: (id: unknown, aadSalt: unknown, createdAt: unknown) => string
  readonly diffAad: (
    ...parts: [id: unknown, createdAt: unknown, expiresAt: unknown, from: unknown]
  ) => string
  readonly diffLines: (left: string, right: string) => LegacyAnswer
  readonly toUnifiedDiff: (left: string, right: string, labels?: object) => LegacyAnswer
  readonly languages: readonly string[]
  readonly maxTagDepth: number
  readonly isTagTooDeep: (tag: string) => boolean
  readonly version: string
  readonly now: () => number
}
