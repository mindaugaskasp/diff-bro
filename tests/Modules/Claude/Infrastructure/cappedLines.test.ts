import { Readable } from 'node:stream'
import { describe, expect, it } from 'vitest'
import { cappedLines } from '../../../../src/Modules/Claude/Infrastructure/cappedLines'

async function linesOf(chunks: readonly (Buffer | string)[], limit = 8): Promise<string[]> {
  const lines: string[] = []
  for await (const line of cappedLines(Readable.from(chunks), limit)) lines.push(line)
  return lines
}

describe('cappedLines', () => {
  it('splits on newlines across chunks, drops a carriage return, and keeps a last unended line', async () => {
    expect(await linesOf(['ab', 'c\r\nde\n', Buffer.from('\nfg')])).toEqual(['abc', 'de', '', 'fg'])
  })

  it('cuts a line longer than the limit as it arrives, one byte past the limit', async () => {
    const lines = await linesOf(['0123456', '789abcdef', 'ghij\nok\n'])
    expect(lines).toEqual(['012345678', 'ok'])
  })

  it('holds no more than one byte past the limit of a line that never ends', async () => {
    const endless = Array.from({ length: 1000 }, () => 'x'.repeat(1024))
    expect(await linesOf(endless, 2048)).toEqual(['x'.repeat(2049)])
  })

  it('yields nothing for no input', async () => {
    expect(await linesOf([])).toEqual([])
  })
})
