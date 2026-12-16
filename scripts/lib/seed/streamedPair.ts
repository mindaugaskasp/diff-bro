import { writeFileSync } from 'node:fs'
import { join } from 'node:path'

// Past the 32 MB streaming threshold (~76 bytes a line): 400k lines came to 29 MB and opened in Monaco.
const STREAM_LINES = 550_000
const CHUNK_LINES = 20_000
const EDIT_EVERY = 5000

const logLine = (index: number, isEdited: boolean): string =>
  `${String(index).padStart(9, '0')} ${isEdited ? 'THIS LINE WAS EDITED' : 'request ok'} ` +
  `session=${String((index * 2654435761) % 1_000_000)} latency=${String(index % 997)}ms ` +
  `path=/api/v2/resource/${String(index % 5000)}\n`

function chunkFrom(start: number, isEditing: boolean): string {
  let chunk = ''
  for (let i = start; i < Math.min(start + CHUNK_LINES, STREAM_LINES); i++)
    chunk += logLine(i, isEditing && i % EDIT_EVERY === 0)
  return chunk
}

// A chunk at a time: building 40 MB as one string is the memory use the feature exists to avoid.
function streamedLog(dir: string, name: string, isEditing: boolean): string {
  const path = join(dir, name)
  writeFileSync(path, '')
  for (let start = 0; start < STREAM_LINES; start += CHUNK_LINES)
    writeFileSync(path, chunkFrom(start, isEditing), { flag: 'a' })
  return path
}

export const createStreamedPair = (dir: string): string[] => [
  streamedLog(dir, 'huge-before.log', false),
  streamedLog(dir, 'huge-after.log', true)
]
