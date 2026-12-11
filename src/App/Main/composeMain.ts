import { type BackupModule, type BackupPorts, startBackup } from '../../Modules/Backup/index'
import {
  type ClipboardModule,
  type ClipboardPorts,
  startClipboard
} from '../../Modules/Clipboard/index'
import { type HandoffPorts, mailRoutes } from '../../Modules/Mail/index'
import { type TextToolsPorts, textToolsRoutes } from '../../Modules/TextTools/index'
import type { Route } from '../../Shared/Ipc/route'
import {
  type ChannelHost,
  type ReportFault,
  registerChannels
} from '../../Shared/Ipc/registerChannels'

export interface MainPorts extends TextToolsPorts, ClipboardPorts, BackupPorts {
  // The clipboard half of the hand-off is the Clipboard module's, wired here.
  readonly mail: Omit<HandoffPorts, 'stageFile' | 'copyPath'>
  // The terminal command's channels: it was started before the app was ready.
  readonly cliRoutes: Route[]
  readonly host: ChannelHost
  readonly reportFault: ReportFault
}

// What a module offers the parts of main that are still legacy.
export interface MainModules {
  readonly clipboard: ClipboardModule
  readonly backup: BackupModule
}

// The main process's composition root: the one place that knows every module.
export function composeMain(ports: MainPorts): MainModules {
  const clipboard = startClipboard(ports)
  const backup = startBackup(ports)
  const mail = { ...ports.mail, stageFile: clipboard.stageFile, copyPath: clipboard.copyPath }
  registerChannels(
    ports.host,
    [
      ...textToolsRoutes(ports),
      ...clipboard.routes,
      ...mailRoutes(mail),
      ...backup.routes,
      ...ports.cliRoutes
    ],
    ports.reportFault
  )
  return { clipboard, backup }
}
