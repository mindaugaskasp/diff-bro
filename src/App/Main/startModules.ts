import type { ChannelHost } from '../../Shared/Ipc/registerChannels'
import { composeMain } from './composeMain'

interface LogRecord {
  readonly source: string
  readonly message: string
  readonly stack?: string | undefined
}

export interface LegacyMain {
  // Electron's ipcMain, by the one method used: this file never imports Electron.
  readonly ipcMain: Readonly<Record<'handle', ChannelHost['listen']>>
  readonly appendLog: (entry: LogRecord) => void
  readonly hashBuffer: (bytes: Uint8Array) => Record<string, string>
}

function faultMessage(fault: unknown): string {
  return fault instanceof Error ? fault.message : String(fault)
}

// Until each module owns its own infrastructure, the legacy main process lends
// its implementations here, and this adapts them to the ports composeMain takes.
export function startModules(legacy: LegacyMain): void {
  composeMain({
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
    },
    hashText: (text) => {
      const {
        md5 = '',
        sha1 = '',
        sha256 = '',
        sha512 = '',
        crc32 = ''
      } = legacy.hashBuffer(Buffer.from(text, 'utf8'))
      return { md5, sha1, sha256, sha512, crc32 }
    }
  })
}
