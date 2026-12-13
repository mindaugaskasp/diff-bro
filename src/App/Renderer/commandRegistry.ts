import { CHROME_COMMANDS } from './chromeCommands'
import { COMPARISON_COMMANDS } from './comparisonCommands'
import type { Command } from './CommandStores'
import { SHARING_COMMANDS } from './sharingCommands'
import { TAB_COMMANDS } from './tabCommands'
import { TOOL_COMMANDS } from './toolCommands'

const ROWS = [
  ...COMPARISON_COMMANDS,
  ...TAB_COMMANDS,
  ...CHROME_COMMANDS,
  ...SHARING_COMMANDS,
  ...TOOL_COMMANDS
]

// Every action a menu, shortcut, palette entry or tool tile can trigger.
export const COMMAND_REGISTRY: ReadonlyMap<string, Command> = new Map(
  ROWS.map((row) => [row.action, row.run])
)
