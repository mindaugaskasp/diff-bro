import { describe, expect, it } from 'vitest'
import { trustKeyChannel } from '../../../../src/Modules/Sharing/Contract/TrustKeyChannel'

const { request } = trustKeyChannel
const KEY = { format: 'diffbro-key/2', sign: 's'.repeat(44), box: 'b'.repeat(44) }

describe('share:addTrustedKeyNamed', () => {
  it('takes a key and the name it is given', () => {
    expect(request.safeParse({ key: KEY, label: 'Ben' }).success).toBe(true)
  })

  it('refuses a key larger than a key file may be', () => {
    const padded = { ...KEY, rotation: 'x'.repeat(64 * 1024) }
    expect(request.safeParse({ key: padded, label: 'Ben' }).success).toBe(false)
  })

  it('refuses a key that is no JSON', () => {
    const looped: Record<string, unknown> = { ...KEY }
    looped['self'] = looped
    expect(request.safeParse({ key: looped, label: 'Ben' }).success).toBe(false)
  })

  it('refuses a name far past what a name may be, and leaves the rest to the name rules', () => {
    expect(request.safeParse({ key: KEY, label: 'x'.repeat(257) }).success).toBe(false)
    expect(request.safeParse({ key: KEY, label: 'x'.repeat(41) }).success).toBe(true)
    expect(request.safeParse({ key: null }).success).toBe(true)
  })
})
