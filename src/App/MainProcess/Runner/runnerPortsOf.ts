import type { Audience, RunnerPorts } from '../../../Modules/Runner/index'
import { fieldOf } from '../Legacy/fieldOf'
import type { LegacyMain } from '../Legacy/LegacyMain'

type Native = RunnerPorts['native']

const CANCEL = 0
const GO_ON = 1

function nativeOf({ runner }: LegacyMain): Native {
  return {
    choice: async (caller, { message, detail, buttons }): Promise<number> => {
      const answer = await runner.showMessageBox(caller, {
        type: 'warning',
        message,
        detail,
        buttons: [...buttons],
        defaultId: GO_ON,
        cancelId: CANCEL
      })
      const pressed = fieldOf(answer, 'response')
      return typeof pressed === 'number' ? pressed : CANCEL
    },
    pickedFile: async (caller, title): Promise<string | null> => {
      const picked = await runner.showOpenDialog(caller, { title, properties: ['openFile'] })
      const paths: unknown = fieldOf(picked, 'filePaths')
      const first: unknown = Array.isArray(paths) ? paths[0] : null
      return fieldOf(picked, 'canceled') !== true && typeof first === 'string' ? first : null
    }
  }
}

// Electron's dialogs, the profile and the library, as the Runner asks for them.
export function runnerPortsOf(legacy: LegacyMain): RunnerPorts {
  const { runner } = legacy
  return {
    translate: legacy.translate,
    settingsFile: () => runner.settingsFile(),
    isSecretSnippet: (snippetId) => runner.isSecretSnippet(snippetId),
    home: () => runner.homedir(),
    native: nativeOf(legacy),
    audienceOf: (caller): Audience => {
      const sender = runner.senderOf(caller)
      return {
        id: sender.id,
        isGone: () => sender.isDestroyed(),
        send: (name, report): void => {
          sender.send(name, report)
        },
        onGone: (listener): void => {
          sender.once('destroyed', listener)
        }
      }
    }
  }
}
