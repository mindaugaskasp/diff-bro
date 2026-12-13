import type { Region } from './Region'

type Sides = Pick<Region, 'ours' | 'theirs'>

// What an answer puts in a region's place, or null for an answer that is not
// one of the four. Both keeps the file's own order: ours came first in it.
export function linesFor(region: Sides, choice: unknown): string[] | null {
  if (choice === 'ours') return [...region.ours]
  if (choice === 'theirs') return [...region.theirs]
  if (choice === 'both') return [...region.ours, ...region.theirs]
  return choice === 'neither' ? [] : null
}
