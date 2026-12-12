const rightOf = (pairs: readonly number[], pair: number): number => pairs[pair * 2 + 1] ?? 0

// The first pile whose top is not below a right line, by binary search.
function pileFor(
  ...[pairs, piles, rightLine]: [readonly number[], readonly number[], number]
): number {
  let [from, until] = [0, piles.length]
  while (from < until) {
    const middle = (from + until) >> 1
    if (rightOf(pairs, piles[middle] ?? 0) < rightLine) from = middle + 1
    else until = middle
  }
  return from
}

// The chosen pairs, walked back from the top of the last pile.
function chainFrom(last: number | undefined, previous: Int32Array): number[] {
  const chosen: number[] = []
  for (let pair = last ?? -1; pair >= 0; pair = previous[pair] ?? -1) chosen.push(pair)
  return chosen.toReversed()
}

// The longest strictly increasing run of the pairs' right lines, by patience
// piles, as indices into the pairs. Anchors must not cross, or the runs
// between them would overlap.
export function longestIncreasing(pairs: readonly number[]): number[] {
  const count = pairs.length / 2
  const previous = new Int32Array(count).fill(-1)
  const piles: number[] = []
  for (let pair = 0; pair < count; pair += 1) {
    const pile = pileFor(pairs, piles, rightOf(pairs, pair))
    previous[pair] = piles[pile - 1] ?? -1
    piles[pile] = pair
  }
  return chainFrom(piles.at(-1), previous)
}
