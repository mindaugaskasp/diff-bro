import { describe, expect, it } from 'vitest'
import { LineParser } from '../../../../../src/Modules/Comparison/Domain/LineIndex/LineParser'

function parseChunks(
  chunks: readonly string[],
  maxLines?: number
): { spans: [number, number][]; parser: LineParser } {
  const spans: [number, number][] = []
  const parser = new LineParser((offset, length) => void spans.push([offset, length]), maxLines)
  for (const chunk of chunks) parser.push(Buffer.from(chunk))
  parser.end()
  return { spans, parser }
}

describe('LineParser', () => {
  it('gives each line its start and its length without the terminator', () => {
    expect(parseChunks(['one\ntwo\r\nthree']).spans).toEqual([
      [0, 3],
      [4, 3],
      [9, 5]
    ])
  })

  it('holds a CR across pushes until the next byte says what it was', () => {
    expect(parseChunks(['a\r', '\nb']).spans).toEqual([
      [0, 1],
      [3, 1]
    ])
    expect(parseChunks(['a\r', 'b\n']).spans).toEqual([[0, 3]])
  })

  it('counts lines and bytes, and is full only once a line past the cap arrives', () => {
    const { parser } = parseChunks(['a\nb\n'], 2)
    expect([parser.count(), parser.bytesSeen(), parser.isFull()]).toEqual([2, 4, false])
    const over = parseChunks(['a\nb\nc\nd\n'], 2).parser
    expect([over.count(), over.isFull()]).toEqual([2, true])
    // The byte that ended the line past the cap was still seen.
    expect(over.bytesSeen()).toBe(6)
  })

  it('takes no byte once it is full', () => {
    const { spans, parser } = parseChunks(['a\nb\n'], 1)
    parser.push(Buffer.from('more\n'))
    expect(spans).toEqual([[0, 1]])
    expect(parser.bytesSeen()).toBe(4)
  })
})
