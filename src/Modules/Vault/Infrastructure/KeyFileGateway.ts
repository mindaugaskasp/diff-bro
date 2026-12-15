import { readFile, writeFile } from 'node:fs/promises'
import type { KeyFile } from '../Application/Ports/KeyFile'

const OWNER_ONLY = 0o600

const isAbsent = (fault: unknown): boolean =>
  typeof fault === 'object' && fault !== null && Reflect.get(fault, 'code') === 'ENOENT'

export class KeyFileGateway implements KeyFile {
  public constructor(private readonly path: () => string) {}

  // Only a file that is truly not there is absent: any other fault must not
  // lead to a new key written over the old one.
  public async bytes(): Promise<Uint8Array | 'absent' | 'unreadable'> {
    try {
      return await readFile(this.path())
    } catch (fault) {
      return isAbsent(fault) ? 'absent' : 'unreadable'
    }
  }

  public async keep(bytes: Uint8Array): Promise<void> {
    await writeFile(this.path(), bytes, { mode: OWNER_ONLY })
  }
}
