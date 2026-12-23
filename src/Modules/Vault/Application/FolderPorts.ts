import type { Desktop } from './Ports/Desktop'
import type { StorageFolder } from './Ports/StorageFolder'
import type { Translate } from './Translate'

export interface FolderPorts {
  readonly storage: StorageFolder
  readonly desktop: Desktop
  readonly translate: Translate
  // Every save landed, and nothing read from the folder remembered: asked
  // before the files move or the app restarts.
  readonly settleStores: () => Promise<void>
}
