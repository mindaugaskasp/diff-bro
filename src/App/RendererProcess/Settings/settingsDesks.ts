import { isMac } from '../../../Shared/Ui/Keyboard/isMac'
import { platformId } from '../../../Shared/Ui/Keyboard/platformId'
import { defaultQuickLookShortcut } from '../../../Shared/Kernel/defaultQuickLookShortcut'

// Main, by what two panes of the settings ask of it. The shapes are
// those of the module's ports.
export const loginItem = {
  isOn: async (): Promise<boolean> => (await window.api.startAtLogin()) === true,
  turn: async (isOn: boolean): Promise<void> => {
    await window.api.setStartAtLogin(isOn)
  }
}

export const shortcutDesk = {
  isMac,
  defaultShortcut: defaultQuickLookShortcut(platformId),
  register: async (accelerator: string): Promise<{ ok: boolean; error?: string }> => {
    const answer = await window.api.quickLookSetShortcut(accelerator)
    const refusal = answer['error']
    return answer['ok'] === true
      ? { ok: true }
      : { ok: false, ...(typeof refusal === 'string' ? { error: refusal } : {}) }
  },
  silence: (isCapturing: boolean): void => {
    window.api.quickLookCapturingShortcut(isCapturing)
  }
}
