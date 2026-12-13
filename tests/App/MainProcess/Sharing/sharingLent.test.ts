import { describe, expect, it, vi } from 'vitest'

const sealed: unknown[] = []
const stored: unknown[] = []

vi.mock('../../../../src/App/MainProcess/Sharing/sharing', () => ({
  SHARING: {
    sealAndWrite: async (sealable: unknown): Promise<object> => {
      sealed.push(sealable)
      return Promise.resolve({ ok: true })
    },
    storeTrusted: async (...given: unknown[]): Promise<void> => {
      stored.push(given)
      return Promise.resolve()
    }
  }
}))

const { SHARING_LENT } = await import('../../../../src/App/MainProcess/Sharing/sharingLent')

describe('SHARING_LENT.sealAndWrite', () => {
  it('seals with nothing but an identity Sharing keeps', async () => {
    for (const identity of [
      null,
      'IDENTITY',
      { pub: {} },
      { priv: { sign: 's' }, pub: { fingerprint: 'f' } }
    ]) {
      await expect(
        SHARING_LENT.sealAndWrite({ entry: {}, recipientFps: ['ab'], identity })
      ).rejects.toThrow('not an identity Sharing keeps')
    }
    expect(sealed).toEqual([])
  })
})

describe('SHARING_LENT.storeTrusted', () => {
  it('trusts nothing but the two public halves of a key', async () => {
    for (const key of [null, 'KEY', { sign: 's' }, { sign: 's', box: 7 }]) {
      await expect(SHARING_LENT.storeTrusted(key, 'ab', 'Ana')).rejects.toThrow('not a public key')
    }
    expect(stored).toEqual([])
  })
})
