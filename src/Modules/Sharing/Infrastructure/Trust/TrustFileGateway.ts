import { readFile, writeFile } from 'node:fs/promises'
import type { TrustFile } from '../../Application/Ports/TrustFile'
import type { TrustedKey } from '../../Domain/Trust/TrustedKey'
import { TrustStoreUnreadableError } from '../../Domain/Trust/TrustStoreUnreadableError'

const isRecord = (entry: unknown): entry is TrustedKey =>
  typeof entry === 'object' && entry !== null

async function storedText(path: string): Promise<string> {
  try {
    return await readFile(path, 'utf8')
  } catch {
    return ''
  }
}

function isList(text: string): boolean {
  try {
    return Array.isArray(JSON.parse(text))
  } catch {
    return false
  }
}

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

  // A file that is there but no list may still be recovered by hand, so it is never written over.
  public async keep(keys: readonly TrustedKey[]): Promise<void> {
    const before = await storedText(this.path())
    if (before.trim() !== '' && !isList(before)) throw new TrustStoreUnreadableError()
    await writeFile(this.path(), JSON.stringify(keys, null, 2))
  }
}
