import type { Copy } from './Copy'

export interface Move {
  readonly files: readonly string[]
  readonly hasFile: (path: string) => boolean
  readonly from: string
  readonly to: string
  readonly join: (folder: string, name: string) => string
  // A reset: what is in use wins over what sits at the destination.
  readonly isSourceWinning?: boolean | undefined
}

// The copies a move needs. Choosing a folder adopts what is already there,
// which is what makes re-pointing at one after a reinstall restore it. A reset
// carries what is in use home, and the stale copy there is renamed aside.
export function plannedCopies(move: Move): Copy[] {
  const copies: Copy[] = []
  for (const name of move.files) {
    const source = move.join(move.from, name)
    const destination = move.join(move.to, name)
    const isOccupied = move.hasFile(destination)
    if (!move.hasFile(source) || (isOccupied && move.isSourceWinning !== true)) continue
    const displace = isOccupied ? `${destination}.superseded` : null
    copies.push({ from: source, to: destination, displace })
  }
  return copies
}
