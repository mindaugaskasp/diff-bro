import { type AppMenuPorts, appMenuRoutes, appMenuSyncRoutes } from '../../Modules/AppMenu/index'
import { type BackupModule, type BackupPorts, startBackup } from '../../Modules/Backup/index'
import { type ClaudePorts, startClaude } from '../../Modules/Claude/index'
import {
  type ClipboardModule,
  type ClipboardPorts,
  startClipboard
} from '../../Modules/Clipboard/index'
import { type ErrorLogPorts, errorLogRoutes } from '../../Modules/ErrorLog/index'
import { type LanModule, type LanPorts, startLan } from '../../Modules/LAN/index'
import { type LinkPorts, linkRoutes } from '../../Modules/Links/index'
import { onboardingRoutes } from '../../Modules/Onboarding/index'
import { type PresentationPorts, presentationRoutes } from '../../Modules/Presentation/index'
import { type HandoffPorts, mailRoutes } from '../../Modules/Mail/index'
import { type QuickLookWindowPorts, quickLookRoutes } from '../../Modules/QuickLook/index'
import { type TrayPorts, trayRoutes } from '../../Modules/Tray/index'
import { type RunnerPorts, startRunner } from '../../Modules/Runner/index'
import { type TextToolsPorts, textToolsRoutes } from '../../Modules/TextTools/index'
import type { VaultModule } from '../../Modules/Vault/index'
import type { Route } from '../../Shared/Ipc/route'
import type { SyncRoute } from '../../Shared/Ipc/syncRoute'
import { type ReportFault, registerChannels } from '../../Shared/Ipc/registerChannels'
import { type SyncChannelHost, registerSyncChannels } from '../../Shared/Ipc/registerSyncChannels'
import type { ChannelHost } from '../../Shared/Ipc/ChannelHost'

export interface MainPorts extends TextToolsPorts, ClipboardPorts, BackupPorts {
  // The clipboard half of the hand-off is the Clipboard module's, wired here.
  readonly mail: Omit<HandoffPorts, 'stageFile' | 'copyPath'>
  readonly runner: RunnerPorts
  readonly claude: ClaudePorts
  readonly lan: LanPorts
  readonly links: LinkPorts
  readonly errorLog: ErrorLogPorts
  readonly tray: TrayPorts
  readonly quickLook: QuickLookWindowPorts
  readonly appMenu: AppMenuPorts
  readonly presentation: PresentationPorts
  // The terminal command's channels: it was started before the app was ready.
  readonly cliRoutes: Route[]
  // The vault was started before the app was ready too: its key and folder
  // are read by both processes.
  readonly vault: Pick<VaultModule, 'routes' | 'syncRoutes'>
  readonly sharing: { readonly routes: Route[] }
  readonly merge: { readonly routes: Route[] }
  readonly snippets: { readonly routes: Route[] }
  readonly comparison: { readonly routes: Route[] }
  readonly imageExport: { readonly routes: Route[] }
  readonly host: ChannelHost & SyncChannelHost
  readonly reportFault: ReportFault
}

// What a module offers the parts of main that are still legacy.
export interface MainModules {
  readonly clipboard: ClipboardModule
  readonly backup: BackupModule
  // Sharing on the local network starts when the app says so.
  readonly lan: Pick<LanModule, 'start'>
}

// The routes of modules a lender in legacy main started before this ran.
function lentRoutes(ports: MainPorts): Route[] {
  const lent = [
    ports.vault,
    ports.sharing,
    ports.merge,
    ports.snippets,
    ports.comparison,
    ports.imageExport
  ]
  return lent.flatMap((module) => module.routes)
}

// The routes of the App shell's own modules, which start nothing.
function shellRoutes(ports: MainPorts): Route[] {
  return [
    ...linkRoutes(ports.links),
    ...errorLogRoutes(ports.errorLog),
    ...trayRoutes(ports.tray),
    ...quickLookRoutes(ports.quickLook),
    ...appMenuRoutes(ports.appMenu),
    ...presentationRoutes(ports.presentation),
    ...onboardingRoutes()
  ]
}

// What a window waits on while it is set up.
const syncRoutesOf = (ports: MainPorts): SyncRoute[] => [
  ...ports.vault.syncRoutes,
  ...appMenuSyncRoutes(ports.appMenu)
]

// The main process's composition root: the one place that knows every module.
export function composeMain(ports: MainPorts): MainModules {
  const clipboard = startClipboard(ports)
  const backup = startBackup(ports)
  const runner = startRunner(ports.runner)
  const lan = startLan(ports.lan)
  // No program a snippet started outlives the app, and no socket either.
  ports.onQuit(async () => {
    runner.stopAll()
    await lan.stop()
  })
  const mail = { ...ports.mail, stageFile: clipboard.stageFile, copyPath: clipboard.copyPath }
  registerChannels(
    ports.host,
    [
      ...textToolsRoutes(ports),
      ...clipboard.routes,
      ...mailRoutes(mail),
      ...shellRoutes(ports),
      ...backup.routes,
      ...ports.cliRoutes,
      ...runner.routes,
      ...startClaude(ports.claude).routes,
      ...lan.routes,
      ...lentRoutes(ports)
    ],
    ports.reportFault
  )
  registerSyncChannels(ports.host, syncRoutesOf(ports), ports.reportFault)
  return { clipboard, backup, lan }
}
