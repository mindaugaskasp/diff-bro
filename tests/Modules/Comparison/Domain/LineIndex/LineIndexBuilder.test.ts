import { describe, expect, it } from 'vitest'
import { LineIndexBuilder } from '../../../../../src/Modules/Comparison/Domain/LineIndex/LineIndexBuilder'
import { MAX_LINE_BYTES } from '../../../../../src/Modules/Comparison/Domain/LineIndex/maxLineBytes'

describe('LineIndexBuilder', () => {
  it('builds four columns exactly as long as the lines added', () => {
    const builder = new LineIndexBuilder()
    builder.add(0, 3, { high: 1, low: 2 })
    builder.add(4, 5, { high: 3, low: 4 })
    const built = builder.build()
    expect(built.count).toBe(2)
    expect([...built.offsets]).toEqual([0, 4])
    expect([...built.lengths]).toEqual([3, 5])
    expect([...built.high]).toEqual([1, 3])
    expect([...built.low]).toEqual([2, 4])
  })

  it('keeps every line when it grows past the room it starts with', () => {
    const builder = new LineIndexBuilder()
    for (let line = 0; line < 3000; line += 1)
      builder.add(line * 2, 1, { high: line, low: line + 1 })
    const built = builder.build()
    expect(built.count).toBe(3000)
    expect([built.offsets[1024], built.high[2999], built.low[2999]]).toEqual([2048, 2999, 3000])
  })

  it('clips a length to what can be shown, and holds an offset past four gigabytes', () => {
    const builder = new LineIndexBuilder()
    builder.add(5_000_000_000, MAX_LINE_BYTES + 9, { high: 0, low: 0 })
    const built = builder.build()
    expect(built.lengths[0]).toBe(MAX_LINE_BYTES)
    expect(built.offsets[0]).toBe(5_000_000_000)
  })
})
