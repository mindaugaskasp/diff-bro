import type { Region } from './AlignmentPart'
import type { LineMatcher } from './lineMatcher'

export interface Trimmed {
  readonly region: Region
  // How many equal lines were peeled off each end.
  readonly head: number
  readonly tail: number
}

function equalHead(isSame: LineMatcher, region: Region): number {
  const most = Math.min(region.leftEnd - region.leftStart, region.rightEnd - region.rightStart)
  let head = 0
  while (head < most && isSame(region.leftStart + head, region.rightStart + head)) head += 1
  return head
}

function equalTail(...[isSame, region, head]: [LineMatcher, Region, number]): number {
  const most =
    Math.min(region.leftEnd - region.leftStart, region.rightEnd - region.rightStart) - head
  let tail = 0
  while (tail < most && isSame(region.leftEnd - 1 - tail, region.rightEnd - 1 - tail)) tail += 1
  return tail
}

// The equal head and tail are peeled off before anything expensive runs:
// two large files usually differ in one place, and this leaves that place.
export function trimmedRegion(isSame: LineMatcher, region: Region): Trimmed {
  const head = equalHead(isSame, region)
  const tail = equalTail(isSame, region, head)
  return {
    head,
    tail,
    region: {
      leftStart: region.leftStart + head,
      leftEnd: region.leftEnd - tail,
      rightStart: region.rightStart + head,
      rightEnd: region.rightEnd - tail
    }
  }
}
