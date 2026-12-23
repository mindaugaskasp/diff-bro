import { describe, expect, it } from 'vitest'
import { sealTextChannel } from '../../../../src/Modules/Vault/Contract/SealTextChannel'

const MEBI = 1024 * 1024
const { request } = sealTextChannel

describe('vault:encrypt', () => {
  it('takes text up to what one request may carry, bound to a short line', () => {
    const asked = { plaintext: 'x'.repeat(256 * MEBI), aad: 'x'.repeat(64 * 1024) }
    expect(request.safeParse(asked).success).toBe(true)
  })

  it('refuses text past that, before it is sealed', () => {
    expect(request.safeParse({ plaintext: 'x'.repeat(256 * MEBI + 1), aad: '' }).success).toBe(
      false
    )
  })

  it('refuses a binding longer than any entry writes', () => {
    expect(request.safeParse({ plaintext: '', aad: 'x'.repeat(64 * 1024 + 1) }).success).toBe(false)
  })
})
