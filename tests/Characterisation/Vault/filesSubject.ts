// The one file that knows where the list of this install's files lives, and
// how a move of the storage folder is planned. The suite beside it was frozen
// through the conversion; only these bindings moved.
import { isStoreName as moduleIsStoreName } from '../../../src/Modules/Vault/Domain/isStoreName'
import { plannedCopies as modulePlannedCopies } from '../../../src/Modules/Vault/Domain/plannedCopies'
import { revealableStoreFile as moduleRevealableStoreFile } from '../../../src/Modules/Vault/Domain/revealableStoreFile'
import { STORE_NAMES as MODULE_STORE_NAMES } from '../../../src/Modules/Vault/Domain/storeNames'
import { TRAVELLING_FILES as MODULE_TRAVELLING_FILES } from '../../../src/Modules/Vault/Domain/travellingFiles'

// The window's named stores, each kept as <name>.json.
export const STORE_NAMES: readonly string[] = MODULE_STORE_NAMES
// Every file that travels when the storage folder moves.
export const TRAVELLING_FILES: readonly string[] = MODULE_TRAVELLING_FILES

export function isStoreName(name: unknown): boolean {
  return moduleIsStoreName(name)
}

// The store file Show in folder may select, or null.
export function revealableStoreFile(name: unknown): string | null {
  return moduleRevealableStoreFile(name)
}

export interface Copy {
  readonly from: string
  readonly to: string
  // A file already at the destination that is renamed aside first.
  readonly displace: string | null
}

export interface Move {
  readonly files: readonly string[]
  // The paths that exist, on either side.
  readonly existing: readonly string[]
  readonly from: string
  readonly to: string
  // A reset: what is in use wins over what sits at the destination.
  readonly isSourceWinning?: boolean
}

export function plannedCopies(move: Move): Copy[] {
  return modulePlannedCopies({
    files: move.files,
    hasFile: (path) => move.existing.includes(path),
    from: move.from,
    to: move.to,
    join: (folder, name) => `${folder}/${name}`,
    isSourceWinning: move.isSourceWinning
  })
}
