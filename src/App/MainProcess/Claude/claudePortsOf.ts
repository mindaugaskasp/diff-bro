import { type ClaudePorts, inboxDirectoryOf } from '../../../Modules/Claude/index'
import { fieldOf } from '../Legacy/fieldOf'
import { inboxOf } from './inboxOf'
import type { LegacyMain } from '../Legacy/LegacyMain'

const CANCEL = 1

// The profile, the vault key and the user's machine, as the Claude module asks for them.
export function claudePortsOf({ claude, translate }: LegacyMain): ClaudePorts {
  return {
    translate,
    profile: () => claude.profile(),
    vaultKey: () => claude.vaultKey(),
    inbox: inboxOf(() => inboxDirectoryOf(claude.profile())),
    native: {
      choice: async (caller, question): Promise<number> => {
        const pressed = fieldOf(await claude.showMessageBox(caller, question), 'response')
        return typeof pressed === 'number' ? pressed : CANCEL
      }
    },
    launch: () => claude.launch(),
    announceInbox: (): void => {
      claude.announceInbox()
    },
    watchFolder: (directory, onChange): void => {
      claude.watchFolder(directory, onChange)
    },
    machine: () => ({
      home: claude.homedir(),
      platform: claude.platform,
      roaming: claude.environment()['APPDATA']
    }),
    environment: () => claude.environment(),
    runProgram: (file, args, options) => claude.runProgram(file, args, options)
  }
}
