import { describe, expect, it } from 'vitest'
import { utf8Length } from '../../../../src/Modules/Claude/Domain/utf8Length'

describe('utf8Length', () => {
  it.each([
    [''],
    ['a'],
    ['\u007F'],
    ['\u0080'],
    ['é'],
    ['߿'],
    ['ࠀ'],
    ['日'],
    ['￿'],
    ['🙂'],
    ['\uD800'],
    ['a\uDFFFb'],
    ['x'.repeat(5) + '🙂é日']
  ])('counts %j as the platform encodes it', (text) => {
    expect(utf8Length(text)).toBe(Buffer.byteLength(text))
  })
})
