import type { ClipboardPorts } from '../../Modules/Clipboard/index'
import type { KdfCost, KeyDeriver, TextToolsPorts } from '../../Modules/TextTools/index'
import type { ChannelHost } from '../../Shared/Ipc/registerChannels'
import { type MainModules, composeMain } from './composeMain'

interface LogRecord {
  readonly source: string
  readonly message: string
  readonly stack?: string | undefined
}

// src/main/kdf.js, under its own names.
interface LegacyKdf {
  readonly SCRYPT_PARAMS: KdfCost
  readonly scryptParamsFor: (envelope: { readonly kdf: unknown }) => KdfCost | null
  readonly deriveKey: (passphrase: string, salt: Uint8Array, cost: KdfCost) => Promise<Uint8Array>
}

// Electron's dialog, by the one method used and under Electron's own names.
type PickAnswer = Readonly<Record<'canceled', boolean>> & { readonly filePaths: readonly string[] }

interface LegacyDialog {
  showOpenDialog(options: {
    readonly title: string
    readonly properties: readonly string[]
  }): Promise<PickAnswer>
}

// Electron's clipboard, by the methods used and under Electron's own names.
interface LegacyClipboard {
  readonly ['readText']: () => string
  readonly ['writeText']: (text: string) => void
  readonly clear: () => void
  readonly ['writeBuffer']: (format: string, bytes: Buffer) => void
}

// Electron's app, by the two methods used.
interface LegacyApp {
  readonly ['getPath']: (name: 'temp') => string
  readonly on: (event: 'will-quit', listener: () => unknown) => unknown
}

export interface LegacyMain {
  // Electron's ipcMain, by the one method used: this file never imports Electron.
  readonly ipcMain: Readonly<Record<'handle', ChannelHost['listen']>>
  readonly appendLog: (entry: LogRecord) => void
  readonly hashBuffer: (bytes: Uint8Array) => Record<string, string>
  readonly hashFile: (path: string) => Promise<Record<string, string>>
  readonly stat: (path: string) => Promise<{ readonly size: number }>
  readonly kdf: LegacyKdf
  readonly dialog: LegacyDialog
  readonly translate: (key: string) => string
  readonly clipboard: LegacyClipboard
  readonly app: LegacyApp
}

type Digests = ReturnType<TextToolsPorts['hashText']>

function faultMessage(fault: unknown): string {
  return fault instanceof Error ? fault.message : String(fault)
}

function digestsOf(found: Readonly<Record<string, string>>): Digests {
  const { md5 = '', sha1 = '', sha256 = '', sha512 = '', crc32 = '' } = found
  return { md5, sha1, sha256, sha512, crc32 }
}

function keyDeriverOf(kdf: LegacyKdf): KeyDeriver {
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
