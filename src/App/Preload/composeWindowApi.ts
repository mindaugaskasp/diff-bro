import { claudeApi } from './claudeApi'
import { type ModuleApi, composePreload } from './composePreload'
import { imageApi } from './imageApi'
import { integrationsApi } from './integrationsApi'
import { lanApi } from './lanApi'
import { type LegacyAppMenuApi, legacyAppMenuApi } from './legacyAppMenuApi'
import { type LegacyBackupApi, legacyBackupApi } from './legacyBackupApi'
import { type LegacyClipboardApi, legacyClipboardApi } from './legacyClipboardApi'
import { type LegacyComparisonApi, legacyComparisonApi } from './legacyComparisonApi'
import { type LegacyErrorLogApi, legacyErrorLogApi } from './legacyErrorLogApi'
import { type LegacyMailApi, legacyMailApi } from './legacyMailApi'
import { type LegacyOnboardingApi, legacyOnboardingApi } from './legacyOnboardingApi'
import { type LegacyPresentationApi, legacyPresentationApi } from './legacyPresentationApi'
import { type LegacyQuickLookApi, legacyQuickLookApi } from './legacyQuickLookApi'
import { type LegacyTextToolsApi, legacyTextToolsApi } from './legacyTextToolsApi'
import { type LegacyTrayApi, legacyTrayApi } from './legacyTrayApi'
import { type LegacyVaultApi, legacyVaultApi } from './legacyVaultApi'
import type { PreloadPorts } from './PreloadPorts'
import { sharingApi } from './sharingApi'
import { shellApi } from './shellApi'
import { workspaceApi } from './workspaceApi'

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
