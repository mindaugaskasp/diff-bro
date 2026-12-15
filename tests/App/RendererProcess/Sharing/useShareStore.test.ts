import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { useShareStore } from '../../../../src/App/RendererProcess/Sharing/useShareStore'
import { recordingApi } from '../recordingApi'

const OK_REPLY = (answer: unknown) => async (): Promise<object> =>
  Promise.resolve({ ok: true, value: answer })

beforeEach(() => {
  setActivePinia(createPinia())
})

describe('useShareStore', () => {
  it('asks main through window.api about this machine own key', async () => {
    const api = recordingApi({
      ownFingerprint: OK_REPLY('fp-own'),
      ownKeyLabel: OK_REPLY('Mine'),
      retiredKeyCount: OK_REPLY(2),
      rotateKey: OK_REPLY({ fingerprint: 'fp-new' })
    })
    const share = useShareStore()
    await expect(share.ownKey()).resolves.toEqual({ fingerprint: 'fp-own', label: 'Mine' })
    await expect(share.retiredCount()).resolves.toBe(2)
    await expect(share.rotateKey()).resolves.toBe('fp-new')
    await share.destroyRetired()
    expect(api.calls.map((call) => call.channel).at(-1)).toBe('destroyRetiredKeys')
  })

  it('asks main through window.api to rename, address and remove a trusted key', async () => {
    const trusted = [{ fingerprint: 'fp-1', label: 'Ada' }]
    const api = recordingApi({ trustedKeys: OK_REPLY(trusted) })
    const share = useShareStore()
    await share.renameTrusted('fp-1', 'Ada L.')
    await share.keepEmail('fp-1', 'ada@example.com')
    share.askRemoval({ fingerprint: 'fp-1', label: 'Ada', email: null })
    await share.removePending()
    expect(api.calls.map((call) => [call.channel, call.given[0]])).toEqual([
      ['renameTrusted', { fingerprint: 'fp-1', label: 'Ada L.' }],
      ['trustedKeys', {}],
      ['keepTrustedEmail', { fingerprint: 'fp-1', email: 'ada@example.com' }],
      ['trustedKeys', {}],
      ['removeTrusted', { fingerprint: 'fp-1' }]
    ])
    expect(share.trusted).toEqual(trusted)
  })
})
