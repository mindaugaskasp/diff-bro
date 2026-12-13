import { numberAt } from '../Domain/Alignment/numberAt'
import { type FileHandle, open } from 'node:fs/promises'
import type { LineIndex } from '../Domain/LineIndex/LineIndex'

async function lineAt(...[file, index, line]: [FileHandle, LineIndex, number]): Promise<string> {
  const length = numberAt(index.lengths, line)
  if (length === 0) return ''
  const buffer = Buffer.allocUnsafe(length)
  const { bytesRead } = await file.read(buffer, 0, length, numberAt(index.offsets, line))
  return buffer.toString('utf8', 0, bytesRead)
}

// Lines [from, until) of a file, read back through its index: one read a
// line, each bounded by the index's own clipped length, so a window costs
// the bytes it shows and nothing more. The range is clamped to the index.
export async function indexedLines(
  ...[index, from, until]: [LineIndex, number, number]
): Promise<string[]> {
  const start = Math.max(0, Math.min(from, index.count))
  const end = Math.max(start, Math.min(until, index.count))
  if (start === end) return []
  const file = await open(index.path, 'r')
  try {
    const lines: string[] = []
    for (let line = start; line < end; line += 1) lines.push(await lineAt(file, index, line))
    return lines
  } finally {
    await file.close()
  }
}
