import { TOOLS } from '../../../Modules/TextTools/renderer'
import { COMMAND_REGISTRY } from './commandRegistry'
import type { CommandStores } from './CommandStores'

export function runCommand(action: string, stores: CommandStores): void {
  void COMMAND_REGISTRY.get(action)?.(stores)
  // One choke point, so a tool opened from anywhere counts towards the palette's recents.
  const tool = TOOLS.find((candidate) => candidate.action === action)
  if (tool) stores.settings.noteToolUsed(tool.id)
}
