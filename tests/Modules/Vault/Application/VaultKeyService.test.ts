import { describe, expect, it } from 'vitest'
import { VaultKeyService } from '../../../../src/Modules/Vault/Application/VaultKeyService'
import { VaultKeyUnavailableError } from '../../../../src/Modules/Vault/Domain/VaultKeyUnavailableError'
import { WRAPPED, keyPortsOver, newKeyWorld } from './keyPorts'

const textOf = (kept: unknown): string =>
  kept instanceof Uint8Array ? Buffer.from(kept).toString() : String(kept)
const hexOf = (key: Uint8Array): string => Buffer.from(key).toString('hex')

describe('VaultKeyService', () => {
  it('makes a thirty-two byte key once, wrapped by the keychain', async () => {
    const world = newKeyWorld()
    const service = new VaultKeyService(keyPortsOver(world))
    const key = await service.key()
    expect(key).toHaveLength(32)
    expect(textOf(world.kept)).toBe(WRAPPED + Buffer.from(key).toString('base64'))
    expect(hexOf(await service.key())).toBe(hexOf(key))
    expect(world.made).toBe(1)
  })

  it('makes one key for two askers at once', async () => {
    const world = newKeyWorld()
    const service = new VaultKeyService(keyPortsOver(world))
    const [first, second] = await Promise.all([service.key(), service.key()])
    expect(hexOf(first)).toBe(hexOf(second))
    expect(world.made).toBe(1)
  })

  it('keeps the key plain, and marked so, where there is no keychain', async () => {
    const world = { ...newKeyWorld(), hasKeychain: false }
    const key = await new VaultKeyService(keyPortsOver(world)).key()
    expect(textOf(world.kept)).toBe(`plain:${Buffer.from(key).toString('base64')}`)
    expect(hexOf(await new VaultKeyService(keyPortsOver(world)).existingKey())).toBe(hexOf(key))
  })

  it('reads a wrapped key back in another process', async () => {
    const world = newKeyWorld()
    const key = await new VaultKeyService(keyPortsOver(world)).key()
    const second = new VaultKeyService(keyPortsOver(world))
    expect(hexOf(await second.existingKey())).toBe(hexOf(key))
    expect(world.made).toBe(1)
  })

  it('never makes a key for the process that may only read one', async () => {
    const world = newKeyWorld()
    const service = new VaultKeyService(keyPortsOver(world))
    await expect(service.existingKey()).rejects.toBeInstanceOf(VaultKeyUnavailableError)
    expect(world.kept).toBe('absent')
    expect(world.made).toBe(0)
  })

  it('refuses a plain key while the keychain works, and leaves it', async () => {
    const planted = Buffer.from(`plain:${Buffer.alloc(32, 7).toString('base64')}`)
    const world = { ...newKeyWorld(), kept: planted }
    const service = new VaultKeyService(keyPortsOver(world))
    await expect(service.key()).rejects.toBeInstanceOf(VaultKeyUnavailableError)
    expect(world.kept).toBe(planted)
    expect(world.made).toBe(0)
  })

  it.each([
    ['cannot be read', 'unreadable' as const],
    ['is empty', new Uint8Array(0)],
    ['is neither plain nor wrapped', Buffer.from('garbage')]
  ])('refuses, and makes no key, when the key file %s', async (_what, kept) => {
    const world = { ...newKeyWorld(), kept }
    await expect(new VaultKeyService(keyPortsOver(world)).key()).rejects.toBeInstanceOf(
      VaultKeyUnavailableError
    )
    expect(world.kept).toBe(kept)
    expect(world.made).toBe(0)
  })

  it('does not remember a refusal: a keychain unlocked later is enough', async () => {
    const world = newKeyWorld()
    const key = await new VaultKeyService(keyPortsOver(world)).key()
    const service = new VaultKeyService(keyPortsOver(world))
    world.isLocked = true
    await expect(service.key()).rejects.toBeInstanceOf(VaultKeyUnavailableError)
    world.isLocked = false
    expect(hexOf(await service.key())).toBe(hexOf(key))
  })
})
