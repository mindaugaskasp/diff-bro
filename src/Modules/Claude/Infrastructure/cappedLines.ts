const NEWLINE = 0x0a
const RETURN = 0x0d

interface Splitter {
  readonly push: (chunk: Buffer) => string[]
  readonly rest: () => string[]
}

function splitterUpTo(limit: number): Splitter {
  const held: { parts: Buffer[]; size: number } = { parts: [], size: 0 }
  const hold = (part: Buffer): void => {
    const room = Math.max(0, limit + 1 - held.size)
    held.parts.push(part.subarray(0, room))
    held.size += Math.min(room, part.length)
  }
  const line = (): string => {
    const bytes = Buffer.concat(held.parts)
    Object.assign(held, { parts: [], size: 0 })
    const end = bytes.at(-1) === RETURN ? bytes.length - 1 : bytes.length
    return bytes.subarray(0, end).toString('utf8')
  }
  return {
    push: (chunk): string[] => {
      const lines: string[] = []
      let rest = chunk
      for (let cut = rest.indexOf(NEWLINE); cut >= 0; cut = rest.indexOf(NEWLINE)) {
        hold(rest.subarray(0, cut))
        lines.push(line())
        rest = rest.subarray(cut + 1)
      }
      hold(rest)
      return lines
    },
    rest: (): string[] => (held.size > 0 ? [line()] : [])
  }
}

// Newline-delimited lines, each held to at most limit + 1 bytes while it
// streams in: a longer one is cut there, never buffered whole, and is still
// longer than the limit, so it is still refused as too large.
export async function* cappedLines(
  input: AsyncIterable<Buffer | string>,
  limit: number
): AsyncGenerator<string> {
  const splitter = splitterUpTo(limit)
  for await (const chunk of input) {
    yield* splitter.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
  }
  yield* splitter.rest()
}
