import type { startSharing } from '../../../Modules/Sharing/index'
import { type ConfigArchive, configArchiveOf } from './configArchiveOf'

type Archive = Parameters<typeof startSharing>[0]['archive']

const NOT_STARTED = 'the Backup module has not started'

const unstarted: Archive = {
  sealConfig: async () => Promise.reject(new Error(NOT_STARTED)),
  openConfig: async () => Promise.reject(new Error(NOT_STARTED)),
  zipArchive: () => {
    throw new Error(NOT_STARTED)
  }
}

const held: { archive: Archive } = { archive: unstarted }

const lentArchive: Archive = {
  sealConfig: async (bundle, passphrase) => held.archive.sealConfig(bundle, passphrase),
  openConfig: async (blob, passphrase) => held.archive.openConfig(blob, passphrase),
  zipArchive: (target, blob) => held.archive.zipArchive(target, blob)
}

// The configuration archive is the Backup module's, which starts after
// Sharing: it is lent here once it has.
export const BACKUP_ARCHIVE = {
  lend: (backup: ConfigArchive): void => {
    held.archive = configArchiveOf(backup)
  },
  archive: lentArchive
}
