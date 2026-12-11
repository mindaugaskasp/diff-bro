import type { Chunk } from './Ports/ProgramRunner'

export interface Batch {
  add(chunk: Chunk): void
  flush(): void
}

export interface BatchOptions {
  readonly send: (chunk: Chunk) => void
  readonly intervalMs?: number
  readonly maxChars?: number
}

const INTERVAL_MS = 50
const MAX_CHARS = 64 * 1024

// Output in batches: a tight print loop otherwise costs one message, and one
// repaint, per line. Order across streams is kept.
export function outputBatch({
  send,
  intervalMs = INTERVAL_MS,
  maxChars = MAX_CHARS
}: BatchOptions): Batch {
  let held: Chunk[] = []
  let heldChars = 0
  let timer: ReturnType<typeof setTimeout> | null = null

  const flush = (): void => {
    if (timer !== null) clearTimeout(timer)
    timer = null
    const leaving = held
    held = []
    heldChars = 0
    for (const chunk of leaving) send(chunk)
  }
  const add = ({ stream, text }: Chunk): void => {
    const last = held.at(-1)
    if (last?.stream === stream) held[held.length - 1] = { stream, text: last.text + text }
    else held.push({ stream, text })
    heldChars += text.length
    if (heldChars >= maxChars) flush()
    else timer ??= setTimeout(flush, intervalMs)
  }
  return { add, flush }
}
