import { afterEach, describe, expect, it, vi } from 'vitest'

const world = vi.hoisted(() => ({ isAvailable: true, backend: 'gnome_libsecret' }))

vi.mock('electron', () => ({
  safeStorage: {
    isEncryptionAvailable: (): boolean => world.isAvailable,
    ['getSelectedStorageBackend']: (): string => world.backend
  }
}))

const { isKeychainProtecting } =
  await import('../../../../src/App/MainProcess/Security/isKeychainProtecting')

const onPlatform = (platform: NodeJS.Platform): void => {
  vi.spyOn(process, 'platform', 'get').mockReturnValue(platform)
}

afterEach(() => {
  vi.restoreAllMocks()
  Object.assign(world, { isAvailable: true, backend: 'gnome_libsecret' })
})

describe('isKeychainProtecting', () => {
  it('is true for a real keychain', () => {
    onPlatform('linux')
    expect(isKeychainProtecting()).toBe(true)
    onPlatform('darwin')
    world.backend = 'basic_text'
    expect(isKeychainProtecting()).toBe(true)
  })

  it('is false where encryption is unavailable', () => {
    onPlatform('darwin')
    world.isAvailable = false
    expect(isKeychainProtecting()).toBe(false)
  })

  it('is false for Linux’s basic_text backend, whose key is written into Chromium', () => {
    onPlatform('linux')
    world.backend = 'basic_text'
    expect(isKeychainProtecting()).toBe(false)
  })
})
