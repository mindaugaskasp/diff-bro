import { describe, expect, it } from 'vitest'
import { composePreload } from '../../../../src/App/WindowApi/composePreload'
import { legacyTextToolsApi } from '../../../../src/App/WindowApi/TextTools/legacyTextToolsApi'

type Sent = [name: string, request: unknown]

function apiAnswering(answer: unknown): {
  api: ReturnType<typeof legacyTextToolsApi>
  sent: Sent[]
} {
  const sent: Sent[] = []
  const modules = composePreload((name, request) => {
    sent.push([name, request])
    return Promise.resolve(answer)
  })
  return { api: legacyTextToolsApi(modules), sent }
}

describe('legacyTextToolsApi', () => {
  it('sends each call as one request object', async () => {
    const { api, sent } = apiAnswering({ ok: true, value: { blob: 'B', plaintext: 'P' } })
    await api.encryptText('secret', 'pw')
    await api.decryptText('blob', 'pw')
    await api.decryptTextRaw({ ciphertext: 'c', key: 'k', iv: 'i' })
    expect(sent).toEqual([
      ['crypto:encryptText', { plaintext: 'secret', passphrase: 'pw', algorithm: undefined }],
      ['crypto:decryptText', { blob: 'blob', passphrase: 'pw' }],
      ['crypto:decryptTextRaw', { ciphertext: 'c', key: 'k', iv: 'i' }]
    ])
  })

  it('answers an encrypt with the bare blob', async () => {
    await expect(
      apiAnswering({ ok: true, value: { blob: 'B' } }).api.encryptText('secret', 'pw')
    ).resolves.toBe('B')
  })

  it('rejects an encrypt answered with the refusal its channel cannot give', async () => {
    const refused = apiAnswering({ ok: false, error: 'bad-key' }).api
    await expect(refused.encryptText('secret', 'pw')).rejects.toThrow(
      'A channel that has no refusal answered with one.'
    )
  })

  it('answers a decrypt in the shape its dialog reads', async () => {
    const opened = apiAnswering({ ok: true, value: { plaintext: 'P' } }).api
    await expect(opened.decryptText('blob', 'pw')).resolves.toEqual({ ok: true, plaintext: 'P' })
    const refused = apiAnswering({ ok: false, error: 'bad-key' }).api
    await expect(refused.decryptTextRaw({ ciphertext: '', key: '', iv: '' })).resolves.toEqual({
      ok: false,
      error: 'bad-key'
    })
  })
})
