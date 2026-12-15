import { MAX_TAG_DEPTH } from '../Tag/maxTagDepth'
import { tagPath } from '../Tag/tagPath'

const partsOf = (tag: string): string[] => tagPath(tag).slice(0, MAX_TAG_DEPTH)

// One path from all of an entry's tags, in name order; a tag that another one
// extends adds no level of its own.
function nestedParts(tags: readonly string[]): string[] {
  const written = tags.map((tag) => partsOf(tag).join('/')).filter((path) => path !== '')
  const paths = [...new Set(written)].toSorted()
  const leaves = paths.filter((path) => !paths.some((other) => other.startsWith(`${path}/`)))
  return leaves.flatMap((path) => path.split('/'))
}

// The paths an entry is placed at: one for each tag, or one for them all.
export function placingParts(tags: readonly string[], isNested: boolean): string[][] {
  return isNested && tags.length > 1 ? [nestedParts(tags)] : tags.map(partsOf)
}
