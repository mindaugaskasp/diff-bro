import type { ClipboardPorts } from '../../Modules/Clipboard/index'
import type { KeyDeriver, TextToolsPorts } from '../../Modules/TextTools/index'
import { claudePortsOf } from './claudePortsOf'
import { lanPortsOf } from './lanPortsOf'
import { type MainModules, composeMain } from './composeMain'
import type { LegacyMain } from './LegacyMain'
import { mailPortsOf } from './mailPortsOf'
import { runnerPortsOf } from './runnerPortsOf'

export type { LegacyMain } from './LegacyMain'

type Digests = ReturnType<TextToolsPorts['hashText']>

function faultMessage(fault: unknown): string {
  return fault instanceof Error ? fault.message : String(fault)
}

function digestsOf(found: Readonly<Record<string, string>>): Digests {
  const { md5 = '', sha1 = '', sha256 = '', sha512 = '', crc32 = '' } = found
  return { md5, sha1, sha256, sha512, crc32 }
}

function keyDeriverOf(kdf: LegacyMain['kdf']): KeyDeriver {
  return {
    pinnedCost: kdf.SCRYPT_PARAMS,
    costFrom: (recorded) => kdf.scryptParamsFor({ kdf: recorded }),
    deriveKey: async (passphrase, salt, cost) => kdf.deriveKey(passphrase, salt, cost)
  }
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
    keyDeriver: keyDeriverOf(legacy.kdf)
  }
}

function clipboardPortsOf(legacy: LegacyMain): ClipboardPorts {
  return {
    pasteboard: {
      text: () => legacy.clipboard.readText(),
      putText: (text): void => {
        legacy.clipboard.writeText(text)
      },
      clear: (): void => {
        legacy.clipboard.clear()
      },
      putFlavour: (format, bytes): void => {
        legacy.clipboard.writeBuffer(format, bytes)
      }
    },
    platform: process.platform,
    temporaryRoot: () => legacy.app.getPath('temp'),
    environment: () => process.env,
    onQuit: (listener): void => {
      legacy.app.on('will-quit', listener)
    }
  }
}

// Until each module owns its own infrastructure, the legacy main process lends
// its implementations here, and this adapts them to the ports composeMain takes.
export function startModules(legacy: LegacyMain): MainModules {
  return composeMain({
    ...textToolsPortsOf(legacy),
    ...clipboardPortsOf(legacy),
    mail: mailPortsOf(legacy),
    runner: runnerPortsOf(legacy),
    claude: claudePortsOf(legacy),
    lan: lanPortsOf(legacy),
    appDirectory: () => legacy.storage.getDataDir(),
    storeFilePath: (fileName) => legacy.storage.dataFile(fileName),
    backupSettings: () => legacy.storage.readSettings(),
    cliRoutes: legacy.cli.routes,
    host: {
      listen: (name, listener): void => {
        legacy.ipcMain.handle(name, listener)
      }
    },
    reportFault: (channelName, fault): void => {
      legacy.appendLog({
        source: 'main',
        message: `Channel ${channelName} failed: ${faultMessage(fault)}`,
        stack: fault instanceof Error ? fault.stack : undefined
      })
    }
  })
}
