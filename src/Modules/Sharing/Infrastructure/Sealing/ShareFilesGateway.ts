import { readFile, stat, writeFile } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import type { ShareFiles } from '../../Application/Ports/ShareFiles'

// A sealed file is refused before it is parsed when it is absurdly large.
const MAX_FILE_BYTES = 64 * 1024 * 1024

export class ShareFilesGateway implements ShareFiles {
  public async jsonAt(path: string): Promise<unknown> {
    const text = await this.textAt(path)
    if (text === null) return undefined
    try {
      const parsed: unknown = JSON.parse(text)
      return parsed
    } catch {
      return undefined
    }
  }

  public async textAt(path: string): Promise<string | null> {
    try {
      const { size } = await stat(path)
      return size > MAX_FILE_BYTES ? null : await readFile(path, 'utf8')
    } catch {
      return null
    }
  }

  public async keepText(path: string, text: string): Promise<void> {
    await writeFile(path, text)
  }

  public async keepBeside(picked: string, name: string, text: string): Promise<string> {
    const path = join(dirname(picked), name)
    await writeFile(path, text)
    return path
  }

  public nameOf(path: string): string {
    return basename(path)
  }
}
