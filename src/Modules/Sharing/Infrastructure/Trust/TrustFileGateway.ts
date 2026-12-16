import { readFile } from 'node:fs/promises'
import type { TrustFile } from '../../Application/Ports/TrustFile'
import type { TrustedKey } from '../../Domain/Trust/TrustedKey'
import { TrustStoreUnreadableError } from '../../Domain/Trust/TrustStoreUnreadableError'
import { replaceFile } from '../Files/replaceFile'

type Read = TrustedKey[] | 'unreadable'

const isRecord = (entry: unknown): entry is TrustedKey =>
  typeof entry === 'object' && entry !== null

const isMissing = (fault: unknown): boolean =>
  typeof fault === 'object' && fault !== null && Reflect.get(fault, 'code') === 'ENOENT'

function trustedIn(text: string): Read {
  if (text.trim() === '') return []
  try {
    const kept: unknown = JSON.parse(text)
    return Array.isArray(kept) ? kept.filter(isRecord) : 'unreadable'
  } catch {
    return 'unreadable'
  }
}

// trusted-keys.json in the storage folder. An empty file holds no keys; one that
// is there but is no list reads as no keys, and is never written over.
export class TrustFileGateway implements TrustFile {
  public constructor(private readonly path: () => string) {}

  public async keys(): Promise<TrustedKey[]> {
    const read = await this.read()
    return read === 'unreadable' ? [] : read
  }

  // A file that is there but no list may still be recovered by hand, so it is never written over.
  public async keep(keys: readonly TrustedKey[]): Promise<void> {
    if ((await this.read()) === 'unreadable') throw new TrustStoreUnreadableError()
    await replaceFile(this.path(), JSON.stringify(keys, null, 2))
  }

  private async read(): Promise<Read> {
    try {
      return trustedIn(await readFile(this.path(), 'utf8'))
    } catch (fault) {
      return isMissing(fault) ? [] : 'unreadable'
    }
  }
}
