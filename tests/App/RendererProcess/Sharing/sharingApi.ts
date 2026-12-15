import type { Recipient } from '../../../../src/Modules/Sharing/Renderer/Recipient'

type WindowApi = Window['api']

export const OWN_FINGERPRINT = 'OWN1-OWN2'

// The channels the sharing dialogs ask main on opening, answered as main would.
export function sharingApi(trusted: Recipient[] = []): Partial<WindowApi> {
  return {
    trustedKeys: () => Promise.resolve({ ok: true, value: trusted }),
    ownFingerprint: () => Promise.resolve({ ok: true, value: OWN_FINGERPRINT }),
    ownKeyLabel: () => Promise.resolve({ ok: true, value: 'Laptop' }),
    retiredKeyCount: () => Promise.resolve({ ok: true, value: 2 })
  }
}
