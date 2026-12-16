// What `make local-seed` writes: the demo library plus the awkward shapes. The tag is what makes --clean exact.
import { externalDiffs, savedDiffs, SNIPPETS } from '../seedFixtures.ts'
import { diffsAt } from './diffFixture.ts'
import { EDGE_DIFFS } from './edgeDiffs.ts'
import { EXTRA_SNIPPETS } from './extraSnippets.ts'
import type { SeededDiff, SnippetFixture } from './fixtureTypes.ts'

export const SEED_TAG = 'seed'

const withSeedTag = <TEntry extends { readonly tags: readonly string[] }>(
  entries: readonly TEntry[]
): TEntry[] => entries.map((entry) => ({ ...entry, tags: [...entry.tags, SEED_TAG] }))

export const localSnippets = (): SnippetFixture[] => withSeedTag([...SNIPPETS, ...EXTRA_SNIPPETS])

export const localDiffs = (now: number): SeededDiff[] =>
  withSeedTag([...savedDiffs(now), ...externalDiffs(now), ...diffsAt(now, EDGE_DIFFS)])
