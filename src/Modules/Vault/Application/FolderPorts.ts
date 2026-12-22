import type { Desktop } from './Ports/Desktop'
import type { StorageFolder } from './Ports/StorageFolder'
import type { Translate } from './Translate'

export interface FolderPorts {
  readonly storage: StorageFolder
  readonly desktop: Desktop
  readonly translate: Translate
}
