import { describe, expect, it } from 'vitest'
import { openText } from '../../../../src/Modules/Vault/Infrastructure/openText'
import { sealText } from '../../../../src/Modules/Vault/Infrastructure/sealText'

const KEY = Buffer.alloc(32, 7)

describe('openText', () => {
  it('opens what sealText sealed, under the same binding', () => {
    expect(openText(KEY, sealText(KEY, 'notes', 'entry|1'), 'entry|1')).toBe('notes')
  })

  it('refuses a box whose tag was cut short, though GCM would check the bytes it has', () => {
    const box = sealText(KEY, '', 'entry|1')
    const cut = Buffer.from(box.data, 'base64').subarray(0, 4).toString('base64')
    expect(openText(KEY, { ...box, data: cut }, 'entry|1')).toBeNull()
  })
})
