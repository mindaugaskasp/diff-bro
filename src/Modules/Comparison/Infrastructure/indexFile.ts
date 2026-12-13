import { open } from 'node:fs/promises'
import type { LineIndex } from '../Domain/LineIndex/LineIndex'
import { LineIndexBuilder } from '../Domain/LineIndex/LineIndexBuilder'
import { LineParser } from '../Domain/LineIndex/LineParser'
import { MAX_INDEXED_LINES } from '../Domain/LineIndex/maxIndexedLines'

const CHUNK_BYTES = 1_048_576

export interface IndexLimits {
  readonly maxLines?: number
  readonly chunkSize?: number
}

// Walks a file a chunk at a time, keeping only the record the parser gives
// for each line.
export async function indexFile(path: string, limits: IndexLimits = {}): Promise<LineIndex> {
  const chunkSize = limits.chunkSize ?? CHUNK_BYTES
  const builder = new LineIndexBuilder()
  const parser = new LineParser((offset, length, digest) => {
    builder.add(offset, length, digest)
  }, limits.maxLines ?? MAX_INDEXED_LINES)
  const file = await open(path, 'r')
  try {
    const buffer = Buffer.allocUnsafe(chunkSize)
    for (let isDone = false; !isDone;) {
      const { bytesRead } = await file.read(buffer, 0, chunkSize, null)
      parser.push(buffer.subarray(0, bytesRead))
      isDone = bytesRead === 0 || parser.isFull()
    }
  } finally {
    await file.close()
  }
  parser.end()
  return {
    path,
    ...builder.build(),
    bytesScanned: parser.bytesSeen(),
    isTruncated: parser.isFull()
  }
}
