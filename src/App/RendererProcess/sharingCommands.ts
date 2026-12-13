import type { CommandRow } from './CommandRow'
import type { CommandStores } from './CommandStores'

export const SHARING_COMMANDS: readonly CommandRow[] = [
  {
    action: 'share-current',
    run: ({ share }: CommandStores): void => {
      share.shareCurrent()
    }
  },
  {
    action: 'import-shared',
    run: ({ share }: CommandStores): void => {
      void share.importShared()
    }
  },
  {
    action: 'export-pubkey',
    run: ({ share }: CommandStores): void => {
      share.openKeyDialog()
    }
  },
  {
    action: 'rotate-key',
    run: ({ share }: CommandStores): void => {
      share.openRotate()
    }
  },
  {
    action: 'copy-pubkey',
    run: ({ share }: CommandStores): void => {
      share.openKeyDialog()
    }
  },
  {
    action: 'add-trusted-key',
    run: ({ share }: CommandStores): void => {
      void share.addKey()
    }
  },
  {
    action: 'manage-keys',
    run: ({ share }: CommandStores): void => {
      share.openKeysPanel()
    }
  },
  {
    action: 'config-backup',
    run: ({ configBackup }: CommandStores): void => {
      configBackup.open('backup')
    }
  },
  {
    action: 'config-restore',
    run: ({ configBackup }: CommandStores): void => {
      configBackup.open('restore')
    }
  }
]
