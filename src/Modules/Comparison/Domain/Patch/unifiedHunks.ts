import type { DiffLine } from './DiffLine'

const CONTEXT = 3

// A side that gives a hunk nothing starts at line 0.
function hunkText(lines: readonly DiffLine[]): string {
  const olds = lines.flatMap((line) => line.oldNo ?? [])
  const news = lines.flatMap((line) => line.newNo ?? [])
  const span = `-${String(olds[0] ?? 0)},${String(olds.length)} +${String(news[0] ?? 0)},${String(news.length)}`
  return `@@ ${span} @@\n${lines.map((line) => line.sign + line.text).join('\n')}\n`
}

// Changes whose context would touch are one hunk.
function changedSpans(lines: readonly DiffLine[]): [number, number][] {
  const spans: [number, number][] = []
  for (const [index, line] of lines.entries()) {
    const open = spans.at(-1)
    if (line.sign === ' ') continue
    if (open && index - open[1] <= 2 * CONTEXT + 1) open[1] = index
    else spans.push([index, index])
  }
  return spans
}

// The hunks of a unified diff, each change with three lines around it.
export function unifiedHunks(lines: readonly DiffLine[]): string[] {
  return changedSpans(lines).map(([first, last]) =>
    hunkText(lines.slice(Math.max(0, first - CONTEXT), last + CONTEXT + 1))
  )
}
