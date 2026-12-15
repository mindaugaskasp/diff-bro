// How a Claude app is told to start the server.
export interface Setup {
  readonly command: string
  readonly args: string[]
  // The line to paste for Claude Code, and the block for Claude Desktop.
  readonly cli: string
  readonly desktopJson: string
}
