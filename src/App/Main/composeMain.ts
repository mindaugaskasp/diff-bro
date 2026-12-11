import { type BackupModule, type BackupPorts, startBackup } from '../../Modules/Backup/index'
import { type ClaudePorts, startClaude } from '../../Modules/Claude/index'
import {
  type ClipboardModule,
  type ClipboardPorts,
  startClipboard
} from '../../Modules/Clipboard/index'
import { type HandoffPorts, mailRoutes } from '../../Modules/Mail/index'
import { type RunnerPorts, startRunner } from '../../Modules/Runner/index'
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
  readonly runner: RunnerPorts
  readonly claude: ClaudePorts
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
  const runner = startRunner(ports.runner)
  // No program a snippet started outlives the app.
  ports.onQuit(async () => {
    runner.stopAll()
    await Promise.resolve()
  })
  const mail = { ...ports.mail, stageFile: clipboard.stageFile, copyPath: clipboard.copyPath }
  registerChannels(
    ports.host,
    [
      ...textToolsRoutes(ports),
      ...clipboard.routes,
      ...mailRoutes(mail),
      ...backup.routes,
      ...ports.cliRoutes,
      ...runner.routes,
      ...startClaude(ports.claude).routes
    ],
    ports.reportFault
  )
  return { clipboard, backup }
}
