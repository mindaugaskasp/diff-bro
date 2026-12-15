import { readFile, rm, writeFile } from 'node:fs/promises'
import type { IdentityFiles, Kept } from '../../Application/Ports/IdentityFiles'

const OWNER_ONLY = 0o600

const isMissing = (fault: unknown): boolean =>
  typeof fault === 'object' && fault !== null && Reflect.get(fault, 'code') === 'ENOENT'

async function keptAt<TContent>(read: () => Promise<TContent>): Promise<Kept<TContent>> {
  try {
    return { content: await read() }
  } catch (fault) {
    return isMissing(fault) ? 'absent' : 'unreadable'
  }
}

// identity.key, identity.pub and retired-keys.key in the storage folder.
export class IdentityFilesGateway implements IdentityFiles {
  public constructor(private readonly fileAt: (name: string) => string) {}

  public privateBytes(): Promise<Kept<Uint8Array>> {
    return keptAt(() => readFile(this.fileAt('identity.key')))
  }

  public publicText(): Promise<Kept<string>> {
    return keptAt(() => readFile(this.fileAt('identity.pub'), 'utf8'))
  }

  public async keep(privateBytes: Uint8Array, publicText: string): Promise<void> {
    await writeFile(this.fileAt('identity.key'), privateBytes, { mode: OWNER_ONLY })
    await writeFile(this.fileAt('identity.pub'), publicText)
  }

  public async retiredBytes(): Promise<Uint8Array | null> {
    try {
      return await readFile(this.fileAt('retired-keys.key'))
    } catch {
      return null
    }
  }

  public async keepRetired(bytes: Uint8Array): Promise<void> {
    await writeFile(this.fileAt('retired-keys.key'), bytes, { mode: OWNER_ONLY })
  }

  public async removeRetired(): Promise<void> {
    await rm(this.fileAt('retired-keys.key'), { force: true })
  }
}
