// A config's text, no text when the file is not there, or unreadable.
export type ConfigText = { readonly text: string | null } | 'unreadable'

// The user's own Claude apps. Every path and command is worked out behind
// this port; the window names a target and nothing else.
export interface ClaudeApps {
  // The Claude Code CLI where an installer puts it, or null.
  cliPath(): string | null
  codeConfigText(): ConfigText
  // Null where Claude Desktop does not ship.
  isDesktopInstalled(): boolean | null
  desktopConfigText(): ConfigText
  keepDesktopConfig(merged: string, previous: string | null): void
  runCli(cli: string, args: string[]): Promise<void>
}
