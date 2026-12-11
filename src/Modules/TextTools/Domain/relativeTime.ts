const SPANS: readonly (readonly [string, number])[] = [
  ['year', 31_536_000_000],
  ['month', 2_592_000_000],
  ['day', 86_400_000],
  ['hour', 3_600_000],
  ['minute', 60_000],
  ['second', 1000]
]

function countOf(count: number, name: string): string {
  return `${String(count)} ${name}${count === 1 ? '' : 's'}`
}

// A signed gap in milliseconds: "in 3 hours", "2 days ago", "just now".
export function relativeTime(gap: number): string {
  const size = Math.abs(gap)
  const span = SPANS.find(([, length]) => size >= length)
  if (!span) return 'just now'
  const phrase = countOf(Math.round(size / span[1]), span[0])
  return gap >= 0 ? `in ${phrase}` : `${phrase} ago`
}
