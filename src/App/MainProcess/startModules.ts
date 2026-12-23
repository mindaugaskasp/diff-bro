import type { ClipboardPorts } from '../../Modules/Clipboard/index'
import type { TextToolsPorts } from '../../Modules/TextTools/index'
import { scryptDeriver } from '../../Modules/Vault/index'
import { claudePortsOf } from './Claude/claudePortsOf'
import { errorLogPortsOf } from './ErrorLog/errorLogPortsOf'
import { lanPortsOf } from './LAN/lanPortsOf'
import { linkPortsOf } from './Links/linkPortsOf'
import { type MainModules, type MainPorts, composeMain } from './composeMain'
import type { LegacyMain } from './Legacy/LegacyMain'
import { mailPortsOf } from './Mail/mailPortsOf'
import { runnerPortsOf } from './Runner/runnerPortsOf'
import { trayPortsOf } from './Tray/trayPortsOf'
import { quickLookPortsOf } from './QuickLook/quickLookPortsOf'
import { armShortcutCapture } from './QuickLook/armShortcutCapture'
import { appMenuPortsOf } from './AppMenu/appMenuPortsOf'
import { presentationPortsOf } from './Presentation/presentationPortsOf'
import { invokeHandlerNames } from './Boot/invokeHandlerNames'
import { reportWhenSmokeTested } from './Boot/reportWhenSmokeTested'
import { fieldOf } from './Legacy/fieldOf'
import { BadRequestError } from '../../Shared/Ipc/BadRequestError'

export type { LegacyMain } from './Legacy/LegacyMain'

type Digests = ReturnType<TextToolsPorts['hashText']>

function faultMessage(fault: unknown): string {
  return fault instanceof Error ? fault.message : String(fault)
}

function digestsOf(found: Readonly<Record<string, string>>): Digests {
  const { md5 = '', sha1 = '', sha256 = '', sha512 = '', crc32 = '' } = found
  return { md5, sha1, sha256, sha512, crc32 }
}

// The renderer never names the path: main shows the picker.
async function pickChecksumFile(legacy: LegacyMain): Promise<string | null> {
  const picked = await legacy.dialog.showOpenDialog({
    title: legacy.translate('dialog.checksumFile'),
    properties: ['openFile']
  })
  return picked.canceled ? null : (picked.filePaths[0] ?? null)
}

function textToolsPortsOf(legacy: LegacyMain): TextToolsPorts {
  return {
    hashText: (text) => digestsOf(legacy.hashBuffer(Buffer.from(text, 'utf8'))),
    hashFile: async (path) => digestsOf(await legacy.hashFile(path)),
    fileSize: async (path) => (await legacy.stat(path)).size,
    pickChecksumFile: async () => pickChecksumFile(legacy),
    keyDeriver: scryptDeriver
  }
}

function clipboardPortsOf(legacy: LegacyMain): ClipboardPorts {
  return {
    pasteboard: legacy.clipboard,
    platform: process.platform,
    temporaryRoot: () => legacy.app.getPath('temp'),
    environment: () => process.env,
    onQuit: (listener): void => {
      legacy.app.on('will-quit', listener)
    }
  }
}

// Only a window of the app is answered: a stranger is refused the way a bad
// request is, before the channel's schema reads a byte of it.
function hostOf(legacy: LegacyMain): MainPorts['host'] {
  return {
    listen: (name, listener): void => {
      legacy.ipcMain.handle(name, async (event, request) => {
        if (!legacy.isOwnFrame(event)) throw new BadRequestError(name)
        return listener(event, request)
      })
    },
    // The window is blocked until returnValue is set.
    listenSync: (name, listener): void => {
      legacy.ipcMain.on?.(name, (event, request) => {
        const answer = legacy.isOwnFrame(event) ? listener(request) : null
        Object.assign(event, { returnValue: answer })
      })
    }
  }
}

// The App shell's own modules: the platform is the shell's to lend.
function shellPortsOf(
  legacy: LegacyMain
): Pick<MainPorts, 'links' | 'errorLog' | 'tray' | 'quickLook' | 'appMenu' | 'presentation'> {
  return {
    links: linkPortsOf(legacy),
    errorLog: errorLogPortsOf(),
    tray: trayPortsOf(),
    quickLook: quickLookPortsOf(),
    appMenu: appMenuPortsOf(),
    presentation: presentationPortsOf()
  }
}

// The one message main takes and never answers: Shared/Ipc has no form for
// it, so it is wired here, in the adapter, and nowhere else.
function listenShortcutCapture(legacy: LegacyMain): void {
  legacy.ipcMain.on?.('quicklook:capturing-shortcut', (event, isCapturing) => {
    if (legacy.isOwnFrame(event)) armShortcutCapture(event, isCapturing)
  })
}

// The packaged smoke script's report waits on the renderer's first word.
function listenSmokeTest(legacy: LegacyMain): void {
  reportWhenSmokeTested(
    (listener) => legacy.ipcMain.once?.('cli:ready', listener),
    () => invokeHandlerNames(legacy.ipcMain)
  )
}

function listenOneWay(legacy: LegacyMain): void {
  listenSmokeTest(legacy)
  listenShortcutCapture(legacy)
  legacy.ipcMain.on?.('cli:ready', (event) => {
    if (legacy.isOwnFrame(event)) legacy.cliReady?.(fieldOf(event, 'sender'))
  })
}

// Until each module owns its own infrastructure, the legacy main process lends
// its implementations here, and this adapts them to the ports composeMain takes.
export function startModules(legacy: LegacyMain): MainModules {
  listenOneWay(legacy)
  return composeMain({
    ...textToolsPortsOf(legacy),
    ...clipboardPortsOf(legacy),
    mail: mailPortsOf(legacy),
    runner: runnerPortsOf(legacy),
    claude: claudePortsOf(legacy),
    lan: lanPortsOf(legacy),
    ...shellPortsOf(legacy),
    appDirectory: () => legacy.vault.folder(),
    storeFilePath: (fileName) => legacy.vault.fileAt(fileName),
    backupSettings: () => legacy.vault.settings(),
    vault: legacy.vault,
    sharing: legacy.sharing,
    merge: legacy.merge,
    snippets: legacy.snippets,
    comparison: legacy.comparison,
    imageExport: legacy.imageExport,
    cliRoutes: legacy.cli.routes,
    host: hostOf(legacy),
    reportFault: (channelName, fault): void => {
      legacy.appendLog({
        source: 'main',
        message: `Channel ${channelName} failed: ${faultMessage(fault)}`,
        stack: fault instanceof Error ? fault.stack : undefined
      })
    }
  })
}
