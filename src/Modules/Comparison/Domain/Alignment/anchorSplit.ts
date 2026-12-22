import { numberAt } from './numberAt'
import type { AlignmentPart } from './AlignmentPart'
import type { Region } from './Region'

interface Anchors {
  readonly pairs: readonly number[]
  readonly chosen: readonly number[]
}

const leftOf = ({ pairs, chosen }: Anchors, place: number): number =>
  numberAt(pairs, numberAt(chosen, place) * 2)
const rightOf = ({ pairs, chosen }: Anchors, place: number): number =>
  numberAt(pairs, numberAt(chosen, place) * 2 + 1)

// How many chosen anchors from one on are consecutive lines on both sides.
function stretchFrom(anchors: Anchors, first: number): number {
  const [left, right] = [leftOf(anchors, first), rightOf(anchors, first)]
  let count = 1
  while (
    first + count < anchors.chosen.length &&
    leftOf(anchors, first + count) === left + count &&
    rightOf(anchors, first + count) === right + count
  ) {
    count += 1
  }
  return count
}

function gapPart(
  ...[cursor, leftEnd, rightEnd]: [{ left: number; right: number }, number, number]
): AlignmentPart[] {
  const isEmpty = leftEnd <= cursor.left && rightEnd <= cursor.right
  if (isEmpty) return []
  return [{ kind: 'region', leftStart: cursor.left, leftEnd, rightStart: cursor.right, rightEnd }]
}

// The region as the anchors cut it: a same run at each stretch of anchors,
// and a smaller region in each gap between them.
export function anchorSplit(anchors: Anchors, region: Region): AlignmentPart[] {
  const parts: AlignmentPart[] = []
  const cursor = { left: region.leftStart, right: region.rightStart }
  for (let place = 0; place < anchors.chosen.length;) {
    const [left, right] = [leftOf(anchors, place), rightOf(anchors, place)]
    const count = stretchFrom(anchors, place)
    parts.push(...gapPart(cursor, left, right), {
      kind: 'same',
      leftStart: left,
      rightStart: right,
      count
    })
    Object.assign(cursor, { left: left + count, right: right + count })
    place += count
  }
  parts.push(...gapPart(cursor, region.leftEnd, region.rightEnd))
  return parts
}
