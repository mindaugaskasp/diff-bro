import { describe, expect, it } from 'vitest'
import { TextCryptService } from '../../../../src/Modules/TextTools/Application/TextCryptService'
import { TextCryptError } from '../../../../src/Modules/TextTools/Domain/TextCrypt/TextCryptError'
import { decryptTextRawRoute } from '../../../../src/Modules/TextTools/Infrastructure/decryptTextRawRoute'
import { decryptTextRoute } from '../../../../src/Modules/TextTools/Infrastructure/decryptTextRoute'
import { encryptTextRoute } from '../../../../src/Modules/TextTools/Infrastructure/encryptTextRoute'
import { FakeCipher } from '../FakeCipher'
import { FakeKeyDeriver } from '../FakeKeyDeriver'

const service = (): TextCryptService => new TextCryptService(new FakeKeyDeriver(), new FakeCipher())

function blobIn(answer: unknown): unknown {
  const sealed: unknown = Reflect.get(Object(answer), 'value')
  return Reflect.get(Object(sealed), 'blob')
}

describe('the text encryption routes', () => {
  it('answer on the wire names the renderer already calls', () => {
    const crypt = service()
    expect([
      encryptTextRoute(crypt).channel.name,
      decryptTextRoute(crypt).channel.name,
      decryptTextRawRoute(crypt).channel.name
    ]).toEqual(['crypto:encryptText', 'crypto:decryptText', 'crypto:decryptTextRaw'])
  })

  it('encrypt to a blob the decrypt route opens', async () => {
    const crypt = service()
    const sealed = await encryptTextRoute(crypt).answer({ plaintext: 'secret', passphrase: 'pw' })
    expect(sealed).toMatchObject({ ok: true })
    const blob = blobIn(sealed)
    await expect(decryptTextRoute(crypt).answer({ blob, passphrase: 'pw' })).resolves.toEqual({
      ok: true,
      value: { plaintext: 'secret' }
    })
  })

  it('refuse a malformed request before the service is reached', async () => {
    const crypt = service()
    await expect(
      encryptTextRoute(crypt).answer({ plaintext: 'x', passphrase: '' })
    ).rejects.toThrow()
    await expect(
      encryptTextRoute(crypt).answer({ plaintext: 'x', passphrase: 'pw', algorithm: 'aes-256-cbc' })
    ).rejects.toThrow()
    await expect(decryptTextRoute(crypt).answer({ blob: 7, passphrase: 'pw' })).rejects.toThrow()
    await expect(decryptTextRawRoute(crypt).answer({ key: 'ab', iv: 'ab' })).rejects.toThrow()
  })

  it('leave a refusal as the domain error the registrar turns into a code', async () => {
    const crypt = service()
    await expect(
      decryptTextRoute(crypt).answer({ blob: 'nope', passphrase: 'pw' })
    ).rejects.toThrow(TextCryptError)
    await expect(
      decryptTextRawRoute(crypt).answer({ key: 'ab', iv: 'ab', ciphertext: 'ab' })
    ).rejects.toThrow(new TextCryptError('bad-key'))
  })

  it('decrypt with a raw key', async () => {
    const request = { key: '00'.repeat(32), iv: '00'.repeat(16), ciphertext: '00'.repeat(16) }
    await expect(decryptTextRawRoute(service()).answer(request)).resolves.toEqual({
      ok: true,
      value: { plaintext: 'opened 16 bytes' }
    })
  })
})
