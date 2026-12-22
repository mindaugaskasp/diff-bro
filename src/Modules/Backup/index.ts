import { join } from 'node:path'
import type { Route } from '../../Shared/Ipc/route'
import type { Result } from '../../Shared/Kernel/Result'
import type { KeyDeriver } from '../../Shared/Ports/KeyDeriver'
import { type ArchiveError, ConfigArchiveService } from './Application/ConfigArchiveService'
import { RollingBackupService, type Taken } from './Application/RollingBackupService'
import { BackupFolderGateway } from './Infrastructure/BackupFolderGateway'
import { backupsRoute } from './Infrastructure/backupsRoute'
import { NodeArchiveCipherGateway } from './Infrastructure/NodeArchiveCipherGateway'
import { pruneBackupsRoute } from './Infrastructure/pruneBackupsRoute'
import { restoreBackupRoute } from './Infrastructure/restoreBackupRoute'
import { StoreFileGateway } from './Infrastructure/StoreFileGateway'
import { zipArchive } from './Infrastructure/zipArchive'
import type { BackupSettings } from './Application/BackupSettings'

export interface BackupPorts {
  readonly keyDeriver: KeyDeriver
  // The app's data directory, asked each time: it can be moved.
  readonly appDirectory: () => string
  // Where a store file of a given name lives.
  readonly storeFilePath: (fileName: string) => string
  readonly backupSettings: () => BackupSettings
}

// What the rest of main may ask of backups while it is still legacy: Sharing
// seals and opens the configuration archive, and a store save offers a backup.
export interface BackupModule {
  readonly routes: Route[]
  readonly backupIfDue: (now?: number) => Taken
  readonly sealConfig: (bundle: unknown, passphrase: string) => Promise<string>
  readonly openConfig: (blob: string, passphrase: string) => Promise<Result<unknown, ArchiveError>>
  // Answers with the path written, or with why it could not be, in words for a terminal.
  readonly zipArchive: (target: string, sealed: string) => Result<string, string>
}

const FOLDER = 'backups'

export function startBackup(ports: BackupPorts): BackupModule {
  const rolling = new RollingBackupService({
    folder: new BackupFolderGateway(() => join(ports.appDirectory(), FOLDER)),
    stores: new StoreFileGateway(ports.storeFilePath),
    settings: ports.backupSettings
  })
  const archive = new ConfigArchiveService(ports.keyDeriver, new NodeArchiveCipherGateway())
  return {
    routes: [backupsRoute(rolling), pruneBackupsRoute(rolling), restoreBackupRoute(rolling)],
    backupIfDue: (now = Date.now()) => rolling.backupIfDue(now),
    sealConfig: (bundle, passphrase) => archive.seal(bundle, passphrase),
    openConfig: (blob, passphrase) => archive.open(blob, passphrase),
    zipArchive: (target, sealed) =>
      zipArchive({ target, sealed, appDirectory: ports.appDirectory() })
  }
}
