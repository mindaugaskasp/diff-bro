import { readFileSync } from 'node:fs'
import { open, rename } from 'node:fs/promises'
import type { StoreFiles } from '../Application/Ports/StoreFiles'
import type { StoreName } from '../Domain/StoreName'

const OWNER_ONLY = 0o600

type Replace = (path: string, contents: string) => Promise<void>

interface Waiting {
  contents: string
  readonly landed: Promise<void>
}

// Written beside, flushed and renamed in, so a crash mid-write cannot leave
// half a store.
async function replaceFile(path: string, contents: string): Promise<void> {
  const beside = `${path}.tmp`
  const file = await open(beside, 'w', OWNER_ONLY)
  try {
    await file.writeFile(contents)
    await file.sync()
  } finally {
    await file.close()
  }
  await rename(beside, path)
}

// Writes leave the caller's thread. One store's writes land one at a time in
// the order asked, and a write that has not begun gives way to a newer one.
export class StoreFilesGateway implements StoreFiles {
  private readonly unwritten = new Map<StoreName, string>()
  private readonly waiting = new Map<StoreName, Waiting>()
  private readonly tails = new Map<StoreName, Promise<void>>()

  public constructor(
    private readonly fileAt: (name: string) => string,
    private readonly replace: Replace = replaceFile
  ) {}

  // What was last asked to be kept, landed or not.
  public text(name: StoreName): string | null {
    const unwritten = this.unwritten.get(name)
    if (unwritten !== undefined) return unwritten
    try {
      return readFileSync(this.fileAt(`${name}.json`), 'utf8')
    } catch {
      return null
    }
  }

  public async keep(name: StoreName, contents: string): Promise<void> {
    this.unwritten.set(name, contents)
    const waiting = this.waiting.get(name)
    if (!waiting) return this.queue(name, contents)
    waiting.contents = contents
    return waiting.landed
  }

  public isSettled(): boolean {
    return this.unwritten.size === 0
  }

  public async settle(): Promise<void> {
    while (!this.isSettled()) await Promise.all(this.tails.values())
  }

  private async queue(name: StoreName, contents: string): Promise<void> {
    const before = this.tails.get(name) ?? Promise.resolve()
    const next: Waiting = { contents, landed: before.then(async () => this.write(name, next)) }
    this.waiting.set(name, next)
    this.tails.set(
      name,
      next.landed.catch(() => undefined)
    )
    return next.landed
  }

  // No longer waiting once it begins: a save from here on queues behind it.
  private async write(name: StoreName, begun: Waiting): Promise<void> {
    this.waiting.delete(name)
    try {
      await this.replace(this.fileAt(`${name}.json`), begun.contents)
    } finally {
      if (!this.waiting.has(name)) this.unwritten.delete(name)
    }
  }
}
