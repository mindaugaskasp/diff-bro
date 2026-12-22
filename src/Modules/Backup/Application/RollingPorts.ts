import type { BackupSettings } from './BackupSettings'
import type { BackupFolder } from './Ports/BackupFolder'
import type { StoreFiles } from './Ports/StoreFiles'

export interface RollingPorts {
  readonly folder: BackupFolder
  readonly stores: StoreFiles
  // Read at each save: the setting can change while the app runs.
  readonly settings: () => BackupSettings
}
