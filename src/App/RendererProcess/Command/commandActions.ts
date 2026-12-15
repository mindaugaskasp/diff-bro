import { COMMAND_REGISTRY } from './commandRegistry'

// The registry's action names, for a caller to check a menu against.
export function commandActions(): string[] {
  return [...COMMAND_REGISTRY.keys()]
}
