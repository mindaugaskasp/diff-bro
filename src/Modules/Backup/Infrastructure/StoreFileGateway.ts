import { readFileSync, writeFileSync } from 'node:fs'
import type { StoreFiles, StoreName } from '../Application/Ports/StoreFiles'

// Reads and writes the store files where the app keeps them.
export class StoreFileGateway implements StoreFiles {
  public constructor(private readonly pathOf: (fileName: string) => string) {}

  public storeOf(name: StoreName): unknown {
    try {
      const parsed: unknown = JSON.parse(readFileSync(this.pathOf(`${name}.json`), 'utf8'))
      return parsed
    } catch {
      return null
    }
  }

  public replace(name: StoreName, store: unknown): void {
    writeFileSync(this.pathOf(`${name}.json`), JSON.stringify(store))
  }
}
