import { describe, expect, it } from 'vitest'
import { toCanonicalUuid } from '../../../../../src/Modules/TextTools/Domain/Uuid/toCanonicalUuid'

const HEX = '886313e13b8a53729b900c9aee199e5d'
const CANONICAL = '886313e1-3b8a-5372-9b90-0c9aee199e5d'

describe('toCanonicalUuid', () => {
  it('takes a prefix or a brace only at the edge it belongs to', () => {
    expect(toCanonicalUuid(`0x${HEX}`)).toBe(CANONICAL)
    expect(toCanonicalUuid(`${HEX.slice(0, 8)}0x${HEX.slice(8)}`)).toBe('')
    expect(toCanonicalUuid(`${HEX.slice(0, 8)}urn:uuid:${HEX.slice(8)}`)).toBe('')
    expect(toCanonicalUuid(`${HEX.slice(0, 8)}{${HEX.slice(8)}`)).toBe('')
    expect(toCanonicalUuid(`${HEX.slice(0, 8)}}${HEX.slice(8)}`)).toBe('')
  })

  it('takes one brace without the other', () => {
    expect(toCanonicalUuid(`{${HEX}`)).toBe(CANONICAL)
    expect(toCanonicalUuid(`${HEX}}`)).toBe(CANONICAL)
  })
})
