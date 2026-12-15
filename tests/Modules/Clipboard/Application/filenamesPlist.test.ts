import { describe, expect, it } from 'vitest'
import { filenamesPlist } from '../../../../src/Modules/Clipboard/Application/filenamesPlist'

const entryOf = (path: string): string =>
  /<string>(.*)<\/string>/.exec(filenamesPlist([path]).toString('utf8'))?.[1] ?? ''

describe('filenamesPlist', () => {
  it('writes each of the five XML characters as its entity, every time it occurs', () => {
    expect(entryOf('/a&b&c')).toBe('/a&amp;b&amp;c')
    expect(entryOf('/a<b>c')).toBe('/a&lt;b&gt;c')
    expect(entryOf('/a"b\'c')).toBe('/a&quot;b&apos;c')
  })

  it('leaves every other character as it is', () => {
    expect(entryOf('/Rūta ir Ąžuolas #1 (final).txt')).toBe('/Rūta ir Ąžuolas #1 (final).txt')
  })

  it('writes an empty array for no paths', () => {
    expect(filenamesPlist([]).toString('utf8')).toContain('<array>\n\n</array>')
  })
})
