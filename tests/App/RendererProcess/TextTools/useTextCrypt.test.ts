import { describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import {
  type TextCryptClient,
  useTextCrypt
} from '../../../../src/App/RendererProcess/TextTools/useTextCrypt'

type Answer = Awaited<ReturnType<TextCryptClient['decryptText']>>

function clientOf(answer: Answer = { ok: true, plaintext: 'opened' }): {
  [TName in keyof TextCryptClient]: ReturnType<typeof vi.fn<TextCryptClient[TName]>>
} {
  return {
    encryptText: vi.fn<TextCryptClient['encryptText']>(() => Promise.resolve('sealed-blob')),
    decryptText: vi.fn<TextCryptClient['decryptText']>(() => Promise.resolve(answer)),
    decryptTextRaw: vi.fn<TextCryptClient['decryptTextRaw']>(() => Promise.resolve(answer))
  }
}

describe('encrypting text with a passphrase', () => {
  it('asks for a passphrase first, and calls nothing', async () => {
    const client = clientOf()
    const crypt = useTextCrypt(client, ref('secret'))
    await crypt.encrypt()
    expect(crypt.error.value).toBe('Enter a passphrase first.')
    expect(client.encryptText).not.toHaveBeenCalled()
  })

  it('refuses a passphrase that is too short', async () => {
    const client = clientOf()
    const crypt = useTextCrypt(client, ref('secret'))
    crypt.passphrase.value = 'short'
    await crypt.encrypt()
    expect(crypt.error.value).toMatch(/^Passphrase must be at least \d+ characters\.$/)
    expect(client.encryptText).not.toHaveBeenCalled()
  })

  it('writes the sealed blob to the output, busy only while it works', async () => {
    const client = clientOf()
    const crypt = useTextCrypt(client, ref('secret'))
    crypt.passphrase.value = 'a long enough passphrase'
    crypt.error.value = 'stale'
    const working = crypt.encrypt()
    expect(crypt.isBusy.value).toBe(true)
    await working
    expect(client.encryptText).toHaveBeenCalledWith('secret', 'a long enough passphrase')
    expect(crypt.output.value).toBe('sealed-blob')
    expect(crypt.error.value).toBeNull()
    expect(crypt.isBusy.value).toBe(false)
  })

  it('is no longer busy when main fails', async () => {
    const client = clientOf()
    client.encryptText.mockRejectedValueOnce(new Error('gone'))
    const crypt = useTextCrypt(client, ref('secret'))
    crypt.passphrase.value = 'a long enough passphrase'
    await expect(crypt.encrypt()).rejects.toThrow('gone')
    expect(crypt.isBusy.value).toBe(false)
  })
})

describe('decrypting text', () => {
  it('asks for a passphrase first', async () => {
    const client = clientOf()
    const crypt = useTextCrypt(client, ref('blob'))
    await crypt.decrypt()
    expect(crypt.error.value).toBe('Enter a passphrase first.')
    expect(client.decryptText).not.toHaveBeenCalled()
  })

  it('opens the input with the passphrase, short or not', async () => {
    const client = clientOf()
    const crypt = useTextCrypt(client, ref('blob'))
    crypt.passphrase.value = 'pw'
    await crypt.decrypt()
    expect(client.decryptText).toHaveBeenCalledWith('blob', 'pw')
    expect(crypt.output.value).toBe('opened')
    expect(crypt.isBusy.value).toBe(false)
  })

  it('says what main refused, and empties the output', async () => {
    const crypt = useTextCrypt(clientOf({ ok: false, error: 'wrong-passphrase' }), ref('blob'))
    crypt.passphrase.value = 'pw'
    crypt.output.value = 'earlier'
    await crypt.decrypt()
    expect(crypt.output.value).toBe('')
    expect(crypt.error.value).toBe('Wrong passphrase, or the data is corrupted.')
  })

  it('needs both a raw key and an IV', async () => {
    const client = clientOf()
    const crypt = useTextCrypt(client, ref('cipher'))
    crypt.keyMode.value = 'rawkey'
    crypt.rawKey.value = 'key'
    await crypt.decrypt()
    expect(crypt.error.value).toBe('Enter the key and IV.')
    crypt.rawKey.value = ''
    crypt.rawIv.value = 'iv'
    await crypt.decrypt()
    expect(crypt.error.value).toBe('Enter the key and IV.')
    expect(client.decryptTextRaw).not.toHaveBeenCalled()
  })

  it('opens AES-256-CBC with the raw key and IV, ignoring any passphrase', async () => {
    const client = clientOf()
    const crypt = useTextCrypt(client, ref('cipher'))
    crypt.keyMode.value = 'rawkey'
    crypt.passphrase.value = 'unused'
    crypt.rawKey.value = 'k'
    crypt.rawIv.value = 'v'
    await crypt.decrypt()
    expect(client.decryptTextRaw).toHaveBeenCalledWith({ ciphertext: 'cipher', key: 'k', iv: 'v' })
    expect(client.decryptText).not.toHaveBeenCalled()
    expect(crypt.output.value).toBe('opened')
  })
})

describe('running the chosen direction', () => {
  it('encrypts by default, and decrypts once decrypt is chosen', async () => {
    const client = clientOf()
    const crypt = useTextCrypt(client, ref('text'))
    crypt.passphrase.value = 'a long enough passphrase'
    expect(crypt.direction.value).toBe('encrypt')
    await crypt.run()
    expect(client.encryptText).toHaveBeenCalledWith('text', 'a long enough passphrase')
    crypt.chooseDirection('decrypt')
    await crypt.run()
    expect(client.decryptText).toHaveBeenCalledWith('text', 'a long enough passphrase')
  })

  it('goes back to a passphrase when encrypt is chosen over a raw key, which only decrypts', () => {
    const crypt = useTextCrypt(clientOf(), ref('text'))
    crypt.chooseDirection('decrypt')
    crypt.keyMode.value = 'rawkey'
    crypt.chooseDirection('decrypt')
    expect(crypt.keyMode.value).toBe('rawkey')
    crypt.chooseDirection('encrypt')
    expect([crypt.direction.value, crypt.keyMode.value]).toEqual(['encrypt', 'passphrase'])
  })
})

describe('using the output as the input', () => {
  it('moves the output into the input and clears the output and the error', () => {
    const input = ref('first')
    const crypt = useTextCrypt(clientOf(), input)
    crypt.output.value = 'second'
    crypt.error.value = 'old'
    crypt.takeOutput()
    expect(input.value).toBe('second')
    expect(crypt.output.value).toBe('')
    expect(crypt.error.value).toBeNull()
  })
})
