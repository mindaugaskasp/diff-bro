// The one file that knows where the list of this install's data files lives,
// and how a move of the data folder is planned. The suite beside it is frozen
// through the conversion; only these bindings move.
import * as legacy from '../../../src/main/dataFiles.js'

function ask(subject: unknown, ...given: readonly unknown[]): unknown {
  return (subject as (...passed: readonly unknown[]) => unknown)(...given)
}

// The window's named stores, each kept as <name>.json.
export const STORE_NAMES: readonly string[] = legacy.STORE_NAMES
// Every file that travels when the data folder moves.
export const TRAVELLING_FILES: readonly string[] = legacy.DATA_FILES

export function isStoreName(name: unknown): boolean {
  return ask(legacy.isStoreName, name) as boolean
}

// The store file Show in folder may select, or null.
export function revealableStoreFile(name: unknown): string | null {
  return ask(legacy.revealableStoreFile, name) as string | null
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
  // A reset: the data in use wins over what sits at the destination.
  readonly isSourceWinning?: boolean
}

export function plannedCopies(move: Move): Copy[] {
  const { files, existing, isSourceWinning } = move
  return ask(legacy.planDataDirMove, {
    files,
    ['exists']: (path: string) => existing.includes(path),
    from: move.from,
    to: move.to,
    join: (folder: string, name: string) => `${folder}/${name}`,
    ...(isSourceWinning === undefined ? {} : { sourceWins: isSourceWinning })
  }) as Copy[]
}
