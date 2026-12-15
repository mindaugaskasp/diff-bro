import type { LanPorts } from '../../../Modules/LAN/index'
import { lanSharingOf } from './lanSharingOf'
import type { LegacyMain } from '../Legacy/LegacyMain'

// Sharing, the profile, Electron's windows and the machine, as the LAN module
// asks for them.
export function lanPortsOf({ lan }: LegacyMain): LanPorts {
  return {
    sharing: lanSharingOf(lan),
    profileFile: (name) => lan.profileFile(name),
    computer: { platform: lan.platform, env: lan.env, hostname: lan.hostname, run: lan.run },
    clipboardText: () => lan.clipboardText(),
    tellWindows: (channel, told): void => {
      lan.tellWindows(channel, told)
    },
    log: (message): void => {
      lan.appendLog({ source: 'lan', level: 'info', message })
    },
    reportFault: (message): void => {
      lan.appendLog({ source: 'lan', message })
    },
    onIdentityChanged: (listener): void => {
      lan.onIdentityPersisted(listener)
    },
    sockets: lan.sockets,
    connect: lan.connect
  }
}
