type Columns = [from: number, until: number]

function sharedHead(ours: string, theirs: string): number {
  let head = 0
  while (head < ours.length && head < theirs.length && ours[head] === theirs[head]) head += 1
  return head
}

function sharedTail(ours: string, theirs: string, head: number): number {
  const room = Math.min(ours.length, theirs.length) - head
  let tail = 0
  while (tail < room && ours.at(-1 - tail) === theirs.at(-1 - tail)) tail += 1
  return tail
}

// Where two lines stop agreeing, as 1-based column pairs on each: the shared
// head and tail are peeled off, which leaves the words that changed. Null
// when they agree.
export function lineColumns(
  ours: string,
  theirs: string
): { ours: Columns; theirs: Columns } | null {
  if (ours === theirs) return null
  const head = sharedHead(ours, theirs)
  const tail = sharedTail(ours, theirs, head)
  return {
    ours: [head + 1, ours.length - tail + 1],
    theirs: [head + 1, theirs.length - tail + 1]
  }
}
