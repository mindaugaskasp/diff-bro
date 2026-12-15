import { claudeApi } from './Claude/claudeApi'
import { type ModuleApi, composePreload } from './composePreload'
import { imageApi } from './ImageExport/imageApi'
import { integrationsApi } from './Runner/integrationsApi'
import { lanApi } from './LAN/lanApi'
import { type LegacyAppMenuApi, legacyAppMenuApi } from './AppMenu/legacyAppMenuApi'
import { type LegacyBackupApi, legacyBackupApi } from './Backup/legacyBackupApi'
import { type LegacyClipboardApi, legacyClipboardApi } from './Clipboard/legacyClipboardApi'
import { type LegacyComparisonApi, legacyComparisonApi } from './Comparison/legacyComparisonApi'
import { type LegacyErrorLogApi, legacyErrorLogApi } from './ErrorLog/legacyErrorLogApi'
import { type LegacyMailApi, legacyMailApi } from './Mail/legacyMailApi'
import { type LegacyOnboardingApi, legacyOnboardingApi } from './Onboarding/legacyOnboardingApi'
import {
  type LegacyPresentationApi,
  legacyPresentationApi
} from './Presentation/legacyPresentationApi'
import { type LegacyQuickLookApi, legacyQuickLookApi } from './QuickLook/legacyQuickLookApi'
import { type LegacyTextToolsApi, legacyTextToolsApi } from './TextTools/legacyTextToolsApi'
import { type LegacyTrayApi, legacyTrayApi } from './Tray/legacyTrayApi'
import { type LegacyVaultApi, legacyVaultApi } from './Vault/legacyVaultApi'
import type { PreloadPorts } from './Channel/PreloadPorts'
import { sharingApi } from './Sharing/sharingApi'
import { shellApi } from './Window/shellApi'
import { workspaceApi } from './Merge/workspaceApi'

type LegacyApis = LegacyVaultApi &
  LegacyTextToolsApi &
  LegacyClipboardApi &
  LegacyMailApi &
  LegacyComparisonApi &
  LegacyAppMenuApi &
  LegacyErrorLogApi &
  LegacyOnboardingApi &
  LegacyBackupApi &
  LegacyPresentationApi &
  LegacyQuickLookApi &
  LegacyTrayApi

type WindowApi = ReturnType<typeof sharingApi> &
  ReturnType<typeof workspaceApi> &
  ReturnType<typeof imageApi> &
  ReturnType<typeof integrationsApi> &
  ReturnType<typeof claudeApi> &
  ReturnType<typeof lanApi> &
  LegacyApis &
  ReturnType<typeof shellApi> &
  Readonly<Record<'getPathForFile', (file: File) => string>>

// The channels still answered in the shapes the legacy renderer reads.
function legacyApis(modules: ModuleApi, { sendSync }: PreloadPorts): LegacyApis {
  return {
    ...legacyVaultApi(modules, sendSync),
    ...legacyTextToolsApi(modules),
    ...legacyClipboardApi(modules),
    ...legacyMailApi(modules),
    ...legacyComparisonApi(modules),
    ...legacyAppMenuApi(modules, sendSync),
    ...legacyErrorLogApi(modules),
    ...legacyOnboardingApi(modules),
    ...legacyBackupApi(modules),
    ...legacyPresentationApi(modules),
    ...legacyQuickLookApi(modules),
    ...legacyTrayApi(modules)
  }
}

// A dropped file's path, which only webUtils can read since Electron 32. It is
// registered with main as a genuine drop, and IPC is FIFO, so the registration
// lands before the read that follows it.
function droppedPathOf(modules: ModuleApi, ports: PreloadPorts): (file: File) => string {
  return (file) => {
    const path = ports.pathForFile(file)
    if (path !== '') void modules.allowDroppedPath({ path })
    return path
  }
}

// window.api, from every module's channels and the shell's own messages.
export function composeWindowApi(ports: PreloadPorts): WindowApi {
  const modules = composePreload(ports.invoke)
  return {
    ...sharingApi(modules),
    ...workspaceApi(modules),
    ...imageApi(modules),
    ...integrationsApi(modules, ports.listen),
    ...claudeApi(modules, ports.listen),
    ...lanApi(modules, ports.listen),
    ...legacyApis(modules, ports),
    ...shellApi(ports),
    getPathForFile: droppedPathOf(modules, ports)
  }
}
