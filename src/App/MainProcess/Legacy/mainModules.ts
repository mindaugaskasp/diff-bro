import { app, dialog, ipcMain } from 'electron'
import { stat } from 'node:fs/promises'
import { hashBuffer, hashFile } from '../../../Modules/Comparison/index'
import { appendLog } from '../ErrorLog/appendLog'
import { BACKUP_ARCHIVE } from '../Backup/backupArchive'
import { BACKUP_OFFER } from '../Backup/backupOffer'
import { claudeLent } from '../Claude/claudeLent'
import { SYSTEM_CLIPBOARD } from '../Clipboard/systemClipboard'
import { CLI } from '../Cli/cli'
import { CLI_ROUTE } from '../Cli/cliRoute'
import { COMPARISON } from '../Comparison/comparison'
import { IMAGE_EXPORT } from '../ImageExport/imageExport'
import { lanLent } from '../LAN/lanLent'
import type { LegacyMain } from './LegacyMain'
import { isOwnFrame } from '../Security/isOwnFrame'
import { mailLent } from '../Mail/mailLent'
import { MERGE } from '../Merge/merge'
import { runnerLent } from '../Runner/runnerLent'
import { SHARING } from '../Sharing/sharing'
import { SNIPPETS } from '../Snippets/snippets'
import { startModules } from '../startModules'
import { t } from '../Locale/t'
import { VAULT } from '../Vault/vault'

const lent = (): LegacyMain => ({
  ipcMain,
  isOwnFrame,
  appendLog,
  hashBuffer,
  hashFile,
  stat,
  vault: VAULT,
  sharing: SHARING,
  merge: MERGE,
  snippets: SNIPPETS,
  comparison: COMPARISON,
  imageExport: IMAGE_EXPORT,
  dialog,
  clipboard: SYSTEM_CLIPBOARD,
  app,
  cli: CLI,
  cliReady: CLI_ROUTE.rendererReady,
  runner: runnerLent,
  claude: claudeLent,
  lan: lanLent,
  mail: mailLent,
  translate: t
})

const held: { startLan: () => void } = { startLan: (): void => undefined }

// The modules' channels, and what the rest of main is lent back. Sharing on
// the local network opens its sockets later, in its own step.
export const MAIN_MODULES = {
  register: (): void => {
    const { backup, lan } = startModules(lent())
    held.startLan = lan.start
    BACKUP_ARCHIVE.lend(backup)
    BACKUP_OFFER.lend(() => {
      backup.backupIfDue()
    })
  },
  startLan: (): void => {
    held.startLan()
  }
}
