import type { Command } from './CommandStores'

// One row of the registry: an action's name and what it runs.
export interface CommandRow {
  readonly action: string
  readonly run: Command
}
