import { describe, expect, it } from 'vitest'
import { CipherService } from '../../../../src/Modules/Vault/Application/CipherService'
import { VaultKeyUnavailableError } from '../../../../src/Modules/Vault/Domain/VaultKeyUnavailableError'
import { keyCodec } from '../../../../src/Modules/Vault/Infrastructure/keyCodec'
import { openText } from '../../../../src/Modules/Vault/Infrastructure/openText'
import { sealText } from '../../../../src/Modules/Vault/Infrastructure/sealText'

const cipher = { seal: sealText, open: openText }

describe('CipherService', () => {
  it('seals and opens under the key it is given, bound to what it is told', async () => {
    const key = keyCodec.fresh()
    const service = new CipherService(() => Promise.resolve(key), cipher)
    const box = await service.seal('žalia', 'd1|1|2|')
    expect(await service.open(box, 'd1|1|2|')).toBe('žalia')
    expect(openText(key, box, 'd1|1|2|')).toBe('žalia')
  })

  it('answers null for a box that does not open under the key', async () => {
    const service = new CipherService(() => Promise.resolve(keyCodec.fresh()), cipher)
    const box = await service.seal('text', 'bound')
    expect(await service.open(box, 'bound-elsewhere')).toBeNull()
    const other = new CipherService(() => Promise.resolve(keyCodec.fresh()), cipher)
    expect(await other.open(box, 'bound')).toBeNull()
  })

  it('asks for the key each time, and lets its refusal through', async () => {
    const asked: string[] = []
    const service = new CipherService(() => {
      asked.push('key')
      return Promise.reject(new VaultKeyUnavailableError())
    }, cipher)
    await expect(service.seal('text', 'bound')).rejects.toBeInstanceOf(VaultKeyUnavailableError)
    await expect(service.open({ iv: 'AAAA', ['data']: 'AAAA' }, 'bound')).rejects.toBeInstanceOf(
      VaultKeyUnavailableError
    )
    expect(asked).toEqual(['key', 'key'])
  })
})
