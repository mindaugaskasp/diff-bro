import type { StoreName } from '../../Domain/StoreName'

export interface StoreFiles {
  // The text last asked to be kept under a name, landed or not, or null.
  text(name: StoreName): string | null
  // Over when this text, or a newer one for the same name, is on disk. One
  // name's texts land in the order they were kept.
  keep(name: StoreName, contents: string): Promise<void>
  isSettled(): boolean
  // Over when nothing kept is still to land.
  settle(): Promise<void>
}
