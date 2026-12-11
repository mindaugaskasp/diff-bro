export interface CommandEntry {
  readonly topic: string
  // Syntax, never translated.
  readonly usage: string
  readonly summaryKey: string
  readonly detailKey: string
}

// Every subcommand, in one place: help prints it, the parser is held to it and
// Settings documents it. The keys are literal so the catalogue check sees them.
export const COMMANDS: readonly CommandEntry[] = [
  {
    topic: 'compare',
    usage: 'diffbro compare <file> [<file>]',
    summaryKey: 'cli.compare.summary',
    detailKey: 'cli.compare.detail'
  },
  {
    topic: 'difftool',
    usage: 'diffbro difftool <file> <file>',
    summaryKey: 'cli.difftool.summary',
    detailKey: 'cli.difftool.detail'
  },
  {
    topic: 'mergetool',
    usage: 'diffbro mergetool <local> <remote> <merged>',
    summaryKey: 'cli.mergetool.summary',
    detailKey: 'cli.mergetool.detail'
  },
  {
    topic: 'open',
    usage: 'diffbro open [<file>]',
    summaryKey: 'cli.open.summary',
    detailKey: 'cli.open.detail'
  },
  {
    topic: 'backup',
    usage: 'diffbro backup <path>',
    summaryKey: 'cli.backup.summary',
    detailKey: 'cli.backup.detail'
  },
  {
    topic: 'create',
    usage: 'diffbro create snippet [--interactive]',
    summaryKey: 'cli.create.summary',
    detailKey: 'cli.create.detail'
  },
  {
    topic: 'clipboard',
    usage: 'diffbro clipboard save',
    summaryKey: 'cli.clipboard.summary',
    detailKey: 'cli.clipboard.detail'
  },
  {
    topic: 'mcp',
    usage: 'diffbro mcp',
    summaryKey: 'cli.mcp.summary',
    detailKey: 'cli.mcp.detail'
  },
  {
    topic: 'help',
    usage: 'diffbro help [<command>]',
    summaryKey: 'cli.help.summary',
    detailKey: 'cli.help.detail'
  }
]
