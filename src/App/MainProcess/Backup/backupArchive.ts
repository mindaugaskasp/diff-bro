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

const held: { archive: Archive; target: string | null } = { archive: unstarted, target: null }

function takeTarget(): string | null {
  const { target } = held
  held.target = null
  return target
}

const lentArchive: Archive = {
  sealConfig: async (bundle, passphrase) => held.archive.sealConfig(bundle, passphrase),
  openConfig: async (blob, passphrase) => held.archive.openConfig(blob, passphrase),
  zipArchive: (blob) => held.archive.zipArchive(blob)
}

// The configuration archive is the Backup module's, which starts after
// Sharing: it is lent here once it has. The destination of a zip is held here
// from the launch argv, like the merge's $MERGED, never taken from a window.
export const BACKUP_ARCHIVE = {
  lend: (backup: ConfigArchive): void => {
    held.archive = configArchiveOf(backup, takeTarget)
  },
  holdTarget: (path: string): void => {
    held.target = path
  },
  archive: lentArchive
}
