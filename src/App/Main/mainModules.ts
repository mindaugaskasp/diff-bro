import { app, clipboard, dialog, ipcMain } from 'electron'
import { stat } from 'node:fs/promises'
import { hashBuffer, hashFile } from '../../Modules/Comparison/index'
import { appendLog } from './appendLog'
import { BACKUP_ARCHIVE } from './backupArchive'
import { BACKUP_OFFER } from './backupOffer'
import { claudeLent } from './claudeLent'
import { CLI } from './cli'
import { CLI_ROUTE } from './cliRoute'
import { COMPARISON } from './comparison'
import { IMAGE_EXPORT } from './imageExport'
import { lanLent } from './lanLent'
import type { LegacyMain } from './LegacyMain'
import { mailLent } from './mailLent'
import { MERGE } from './merge'
import { runnerLent } from './runnerLent'
import { SHARING } from './sharing'
import { SNIPPETS } from './snippets'
import { startModules } from './startModules'
import { t } from './t'
import { VAULT } from './vault'

const lent = (): LegacyMain => ({
  ipcMain,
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
  clipboard,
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
