import { readFile, writeFile } from 'node:fs/promises'
import type { TrustFile } from '../../Application/Ports/TrustFile'
import type { TrustedKey } from '../../Domain/Trust/TrustedKey'

const isRecord = (entry: unknown): entry is TrustedKey =>
  typeof entry === 'object' && entry !== null

// trusted-keys.json in the storage folder.
export class TrustFileGateway implements TrustFile {
  public constructor(private readonly path: () => string) {}

  public async keys(): Promise<TrustedKey[]> {
    try {
      const kept: unknown = JSON.parse(await readFile(this.path(), 'utf8'))
      return Array.isArray(kept) ? kept.filter(isRecord) : []
    } catch {
      return []
    }
  }

  public async keep(keys: readonly TrustedKey[]): Promise<void> {
    await writeFile(this.path(), JSON.stringify(keys, null, 2))
  }
}
