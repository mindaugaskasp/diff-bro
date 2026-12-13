import { describe, expect, it, vi } from 'vitest'

const sealed: unknown[] = []

vi.mock('../../../src/App/Main/sharing', () => ({
  SHARING: {
    sealAndWrite: async (sealable: unknown): Promise<object> => {
      sealed.push(sealable)
      return Promise.resolve({ ok: true })
    }
  }
}))

const { SHARING_LENT } = await import('../../../src/App/Main/sharingLent')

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
