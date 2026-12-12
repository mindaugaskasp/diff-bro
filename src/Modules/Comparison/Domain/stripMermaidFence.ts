const FENCE_OPEN = /^```[ \t]*([\w-]*)[ \t]*$/u
const FENCE_CLOSE = /^```[ \t]*$/u

const isBlank = (line: string | undefined): boolean => (line ?? '').trim() === ''

// The run of lines between the first and the last that is not blank, so
// that blank lines around a text never decide whether it is fenced.
function trimmedRange(lines: readonly string[]): [number, number] {
  let [start, end] = [0, lines.length]
  while (start < end && isBlank(lines[start])) start += 1
  while (end > start && isBlank(lines[end - 1])) end -= 1
  return [start, end]
}

function isMermaidFence(line: string | undefined): boolean {
  const tag = FENCE_OPEN.exec((line ?? '').trim())?.[1]
  return tag !== undefined && (tag === '' || tag.toLowerCase() === 'mermaid')
}

// A text without the mermaid fence, or the bare one, that wraps it, which
// Mermaid would fail to parse. Anything else comes back untouched.
export function stripMermaidFence(text: unknown): string {
  const source = typeof text === 'string' ? text : ''
  const lines = source.split('\n')
  const [start, end] = trimmedRange(lines)
  const isClosed = end - 1 > start && FENCE_CLOSE.test((lines[end - 1] ?? '').trim())
  return isMermaidFence(lines[start]) && isClosed
    ? lines.slice(start + 1, end - 1).join('\n')
    : source
}
