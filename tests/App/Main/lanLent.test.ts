import { describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => ({ app: {}, BrowserWindow: {}, clipboard: {} }))
vi.mock('../../../src/App/Main/sharingLent', () => ({ SHARING_LENT: {} }))
vi.mock('../../../src/App/Main/vault', () => ({ VAULT: {} }))

const { lanLent } = await import('../../../src/App/Main/lanLent')

describe('lanLent.pairingKeyText', () => {
  it('writes no pairing text for what is not a key', () => {
    for (const pub of [null, undefined, 'KEY', 7]) {
      expect(() => lanLent.pairingKeyText(pub)).toThrow('not a public key')
    }
  })
})
