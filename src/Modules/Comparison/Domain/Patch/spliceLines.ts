// Spreading a replacement into splice passes one argument a line, which a
// hunk of a patch someone hands in can push past the engine's limit.
const CHUNK = 8192

// Puts lines in place of a run of others, however many there are.
export function spliceLines(
  ...[lines, span, replacement]: [string[], { start: number; count: number }, readonly string[]]
): void {
  lines.splice(span.start, span.count)
  for (let done = 0; done < replacement.length; done += CHUNK) {
    lines.splice(span.start + done, 0, ...replacement.slice(done, done + CHUNK))
  }
}
