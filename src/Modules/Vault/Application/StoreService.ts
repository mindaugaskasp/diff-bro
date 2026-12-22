import { isStoreName } from '../Domain/isStoreName'
import type { StoreFiles } from './Ports/StoreFiles'

const BACKED_UP = ['vault', 'snippets']

function parsedOrNull(text: string | null): unknown {
  try {
    return JSON.parse(text ?? 'null')
  } catch {
    return null
  }
}

function settingsOf(text: string | null): Readonly<Record<string, unknown>> {
  const parsed = parsedOrNull(text)
  return typeof parsed === 'object' && parsed !== null ? { ...parsed } : {}
}

// The window's named stores, and what main itself reads of them.
export class StoreService {
  private settingsRead: Readonly<Record<string, unknown>> | null = null

  public constructor(
    private readonly files: StoreFiles,
    private readonly offerBackup: () => void
  ) {}

  public text(name: unknown): string | null {
    return isStoreName(name) ? this.files.text(name) : null
  }

  // A save of saved items is what offers a backup; whether one is taken is
  // the backup's to decide.
  public async keep(name: string, contents: string): Promise<void> {
    if (!isStoreName(name)) return
    if (name === 'settings') this.forgetSettings()
    await this.files.keep(name, contents)
    if (BACKED_UP.includes(name)) this.offerBackup()
  }

  // Read and parsed once: only a save through here, or a moved folder,
  // changes what the file says.
  public settings(): Readonly<Record<string, unknown>> {
    this.settingsRead ??= settingsOf(this.files.text('settings'))
    return this.settingsRead
  }

  public forgetSettings(): void {
    this.settingsRead = null
  }

  public hasUnwritten(): boolean {
    return !this.files.isSettled()
  }

  public async settle(): Promise<void> {
    return this.files.settle()
  }
}
