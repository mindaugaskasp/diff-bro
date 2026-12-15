import type { StoreName } from '../../Domain/StoreName'

export interface StoreFiles {
  // The text kept under a name, or null.
  text(name: StoreName): string | null
  keep(name: StoreName, contents: string): void
}
