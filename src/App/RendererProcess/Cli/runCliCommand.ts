import { CLI_COMMANDS } from './cliCommands'
import type { CommandStores } from '../Command/CommandStores'
import { stringOf } from '../ErrorLog/stringOf'

// A launch main forwarded, run by its name; it answers what its handler did.
export function runCliCommand(launch: unknown, stores: CommandStores): unknown {
  if (typeof launch !== 'object' || launch === null) return undefined
  const name = stringOf(Reflect.get(launch, 'name'))
  return CLI_COMMANDS.get(name)?.(stores, launch)
}
