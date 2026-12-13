import { describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => ({ app: {}, BrowserWindow: {}, clipboard: {} }))
vi.mock('../../../src/App/MainProcess/sharingLent', () => ({ SHARING_LENT: {} }))
vi.mock('../../../src/App/MainProcess/vault', () => ({ VAULT: {} }))

const { lanLent } = await import('../../../src/App/MainProcess/lanLent')

describe('lanLent.pairingKeyText', () => {
  it('writes no pairing text for what is not a key', () => {
    for (const pub of [null, undefined, 'KEY', 7]) {
      expect(() => lanLent.pairingKeyText(pub)).toThrow('not a public key')
    }
  })
})
