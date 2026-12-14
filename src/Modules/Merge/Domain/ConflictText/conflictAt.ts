import { CONFLICT_MARKERS } from './conflictMarkers'
import type { ConflictSegment } from './ConflictSegment'
import { withoutEnding } from './withoutEnding'

type Side = 'ours' | 'ancestor' | 'theirs'

interface Sides {
  readonly ours: string[]
  readonly theirs: string[]
  ancestor: string[] | null
}

const labelOf = (match: RegExpExecArray | null): string => (match?.[1] ?? '').trim()

// The side the lines after a marker belong to, or null for a line that is
// no marker.
function sideAfter(line: string): Side | null {
  if (CONFLICT_MARKERS.ancestor.test(line)) return 'ancestor'
  return CONFLICT_MARKERS.splits.test(line) ? 'theirs' : null
}

// Puts a line on the side being read, or turns to the side a marker opens.
function sideOnceRead(...[sides, side, raw]: [Sides, Side, string]): Side {
  const next = sideAfter(withoutEnding(raw))
  if (next === null) sides[side]?.push(raw)
  if (next === 'ancestor') Object.assign(sides, { ancestor: [] })
  return next ?? side
}

interface Bounds {
  readonly start: number
  readonly end: number
  readonly opening: string
  readonly closing: string
}

function segmentOf({ start, end, opening, closing }: Bounds, sides: Sides): ConflictSegment {
  const { opens, closes } = CONFLICT_MARKERS
  return {
    kind: 'conflict',
    startLine: start + 1,
    endLine: end + 1,
    oursLabel: labelOf(opens.exec(withoutEnding(opening))),
    theirsLabel: labelOf(closes.exec(withoutEnding(closing))),
    ours: sides.ours.map(withoutEnding),
    theirs: sides.theirs.map(withoutEnding),
    ancestor: sides.ancestor?.map(withoutEnding) ?? null,
    oursRaw: sides.ours,
    theirsRaw: sides.theirs
  }
}

// The conflict that opens on a line, and the line it closes on. Null for one
// that never closes: a conflict git wrote always does, and guessing which
// side the rest belongs to would silently drop the other.
export function conflictAt(
  raw: readonly string[],
  [start, opening]: readonly [number, string]
): { conflict: ConflictSegment; end: number } | null {
  const sides: Sides = { ours: [], theirs: [], ancestor: null }
  let side: Side = 'ours'
  for (const [offset, line] of raw.slice(start + 1).entries()) {
    const end = start + 1 + offset
    if (CONFLICT_MARKERS.closes.test(withoutEnding(line))) {
      return { conflict: segmentOf({ start, end, opening, closing: line }, sides), end }
    }
    side = sideOnceRead(sides, side, line)
  }
  return null
}
