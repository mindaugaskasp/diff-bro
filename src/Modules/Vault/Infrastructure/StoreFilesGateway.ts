import { closeSync, fsyncSync, openSync, readFileSync, renameSync, writeSync } from 'node:fs'
import type { StoreFiles } from '../Application/Ports/StoreFiles'
import type { StoreName } from '../Domain/StoreName'

const OWNER_ONLY = 0o600

// Written beside, flushed and renamed in, so a crash mid-write cannot leave
// half a store.
function replaceFile(path: string, contents: string): void {
  const beside = `${path}.tmp`
  const descriptor = openSync(beside, 'w', OWNER_ONLY)
  try {
    writeSync(descriptor, contents)
    fsyncSync(descriptor)
  } finally {
    closeSync(descriptor)
  }
  renameSync(beside, path)
}

export class StoreFilesGateway implements StoreFiles {
  public constructor(private readonly fileAt: (name: string) => string) {}

  public text(name: StoreName): string | null {
    try {
      return readFileSync(this.fileAt(`${name}.json`), 'utf8')
    } catch {
      return null
    }
  }

  public keep(name: StoreName, contents: string): void {
    replaceFile(this.fileAt(`${name}.json`), contents)
  }
}
