export type WindowedRow<TEntry> =
  { readonly entry: TEntry } | { readonly gap: number; readonly from: number }

interface Shown<TEntry> {
  readonly items: readonly TEntry[]
  readonly start: number
  readonly end: number
  readonly rowHeight: number
  // Places drawn wherever the window is.
  readonly kept: readonly number[]
}

type Run = readonly [from: number, upTo: number]

const alone = (place: number): Run => [place, place + 1]

function runsOf<TEntry>({ items, start, end, kept }: Shown<TEntry>): Run[] {
  const outside = [...new Set(kept)]
    .filter((place) => place >= 0 && place < items.length && (place < start || place >= end))
    .toSorted((first, second) => first - second)
  return [
    ...outside.filter((place) => place < start).map(alone),
    [start, end],
    ...outside.filter((place) => place >= end).map(alone)
  ]
}

// The rows of a window in order, with a gap as tall as each stretch left out.
export function windowedRows<TEntry>(shown: Shown<TEntry>): WindowedRow<TEntry>[] {
  const { items, rowHeight } = shown
  const lines: WindowedRow<TEntry>[] = []
  let drawn = 0
  for (const [from, upTo] of runsOf(shown)) {
    if (from > drawn) lines.push({ gap: (from - drawn) * rowHeight, from: drawn })
    lines.push(...items.slice(from, upTo).map((entry) => ({ entry })))
    drawn = upTo
  }
  if (items.length > drawn) lines.push({ gap: (items.length - drawn) * rowHeight, from: drawn })
  return lines
}
