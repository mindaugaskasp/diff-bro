import { describe, expect, it } from 'vitest'
import { saveStoreChannel } from '../../../../src/Modules/Vault/Contract/SaveStoreChannel'

const MEBI = 1024 * 1024
const { request } = saveStoreChannel

describe('store:save', () => {
  it('takes a store up to what its name allows', () => {
    expect(request.safeParse({ name: 'settings', contents: 'x'.repeat(16 * MEBI) }).success).toBe(
      true
    )
    expect(request.safeParse({ name: 'vault', contents: 'x'.repeat(256 * MEBI) }).success).toBe(
      true
    )
  })

  it('refuses a store longer than its name allows, before anything is written', () => {
    expect(
      request.safeParse({ name: 'settings', contents: 'x'.repeat(16 * MEBI + 1) }).success
    ).toBe(false)
    expect(request.safeParse({ name: 'session', contents: 'x'.repeat(17 * MEBI) }).success).toBe(
      false
    )
    expect(request.safeParse({ name: 'vault', contents: 'x'.repeat(256 * MEBI + 1) }).success).toBe(
      false
    )
  })

  it('still refuses a name that is no store', () => {
    expect(request.safeParse({ name: 'trusted-keys', contents: '' }).success).toBe(false)
  })
})
