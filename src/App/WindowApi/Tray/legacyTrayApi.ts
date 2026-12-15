import type { ModuleApi } from '../composePreload'

type LegacyAnswer = Readonly<Record<string, unknown>>

export interface LegacyTrayApi {
  readonly ['traySupported']: () => Promise<boolean>
  readonly ['startAtLogin']: () => Promise<boolean>
  readonly setStartAtLogin: (isOn: unknown) => Promise<LegacyAnswer>
}

// The tray's channels under the names and shapes the legacy settings still
// use. Each goes when its caller converts.
export function legacyTrayApi(modules: ModuleApi): LegacyTrayApi {
  return {
    ['traySupported']: async (): Promise<boolean> => {
      const answer = await modules.traySupported({})
      return answer.ok && answer.value
    },
    ['startAtLogin']: async (): Promise<boolean> => {
      const answer = await modules.startAtLogin({})
      return answer.ok && answer.value
    },
    setStartAtLogin: async (isOn): Promise<LegacyAnswer> => {
      const answer = await modules.setStartAtLogin(isOn === true)
      return answer.ok ? { ok: true, openAtLogin: answer.value } : answer
    }
  }
}
