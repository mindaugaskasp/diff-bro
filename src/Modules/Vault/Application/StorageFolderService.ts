import type { Result } from '../../../Shared/Kernel/Result'
import { err } from '../../../Shared/Kernel/err'
import { ok } from '../../../Shared/Kernel/ok'
import { revealableStoreFile } from '../Domain/revealableStoreFile'
import type { Desktop } from './Ports/Desktop'
import type { StorageFolder } from './Ports/StorageFolder'

type Translate = (key: string, named?: Readonly<Record<string, string>>) => string
type Moved = Result<{ dir: string }, 'cancelled'>

export interface FolderPorts {
  readonly storage: StorageFolder
  readonly desktop: Desktop
  readonly translate: Translate
}

// Where this install's files live, and moving them. A move restarts the app,
// so it is confirmed between the pick and the move: after it would be too late.
export class StorageFolderService {
  public constructor(private readonly ports: FolderPorts) {}

  public location(): { dir: string; isDefault: boolean } {
    const { storage } = this.ports
    return { dir: storage.folder(), isDefault: storage.folder() === storage.profile() }
  }

  // Keeps what a chosen folder already holds, so re-pointing at one after a
  // reinstall restores it.
  public async choose(): Promise<Moved> {
    const { storage, desktop, translate } = this.ports
    const picked = await desktop.pickFolder(translate('dialog.chooseDataFolder'))
    if (picked === null || !(await this.isRestartConfirmed(picked))) return err('cancelled')
    return ok({ dir: storage.moveTo(picked, false) })
  }

  // Carries what is in use back to the profile. Anything stale there is moved
  // aside, never obeyed.
  public async reset(): Promise<Moved> {
    const { storage } = this.ports
    const home = storage.profile()
    if (!(await this.isRestartConfirmed(home))) return err('cancelled')
    return ok({ dir: storage.moveTo(home, true) })
  }

  public reveal(): void {
    this.ports.desktop.openFolder(this.ports.storage.folder())
  }

  // The window names a store, never a path.
  public revealStore(name: unknown): Result<null, 'unknown-store'> {
    const file = revealableStoreFile(name)
    if (file === null) return err('unknown-store')
    this.ports.desktop.selectFile(this.ports.storage.fileAt(file))
    return ok(null)
  }

  public relaunch(): void {
    this.ports.desktop.relaunch()
  }

  private async isRestartConfirmed(dir: string): Promise<boolean> {
    const { desktop, translate } = this.ports
    const pressed = await desktop.ask({
      type: 'question',
      buttons: [translate('storageSettings.proceed'), translate('common.cancel')],
      defaultId: 0,
      cancelId: 1,
      message: translate('storageSettings.restartTitle'),
      detail: translate('storageSettings.restartDetail', { dir })
    })
    return pressed === 0
  }
}
