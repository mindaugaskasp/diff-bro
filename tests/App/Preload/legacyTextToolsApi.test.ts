import { describe, expect, it } from 'vitest'
import { composePreload } from '../../../src/App/Preload/composePreload'
import { legacyTextToolsApi } from '../../../src/App/Preload/legacyTextToolsApi'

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

const DIGESTS = { md5: 'a', sha1: 'b', sha256: 'c', sha512: 'd', crc32: 'e' }

describe('legacyTextToolsApi', () => {
  it('sends each call as one request object', async () => {
    const { api, sent } = apiAnswering({ ok: true, value: { blob: 'B', plaintext: 'P' } })
    await api.encryptText('secret', 'pw')
    await api.decryptText('blob', 'pw')
    await api.decryptTextRaw({ ciphertext: 'c', key: 'k', iv: 'i' })
    await api.hashFile()
    expect(sent).toEqual([
      ['crypto:encryptText', { plaintext: 'secret', passphrase: 'pw', algorithm: undefined }],
      ['crypto:decryptText', { blob: 'blob', passphrase: 'pw' }],
      ['crypto:decryptTextRaw', { ciphertext: 'c', key: 'k', iv: 'i' }],
      ['hash:file', {}]
    ])
  })

  it('answers an encrypt with the bare blob and a hash with the bare digests', async () => {
    await expect(
      apiAnswering({ ok: true, value: { blob: 'B' } }).api.encryptText('secret', 'pw')
    ).resolves.toBe('B')
    await expect(apiAnswering({ ok: true, value: DIGESTS }).api.hashText('abc')).resolves.toEqual(
      DIGESTS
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

  it('answers a checksum as a file, a cancel or an error', async () => {
    const hashed = { name: 'a.txt', size: 3, digests: DIGESTS }
    await expect(apiAnswering({ ok: true, value: hashed }).api.hashFile()).resolves.toEqual(hashed)
    await expect(apiAnswering({ ok: true, value: null }).api.hashFile()).resolves.toEqual({
      canceled: true
    })
    await expect(apiAnswering({ ok: false, error: 'EACCES' }).api.hashFile()).resolves.toEqual({
      error: 'EACCES'
    })
  })
})
