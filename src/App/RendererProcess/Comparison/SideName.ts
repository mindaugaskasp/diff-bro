import type { useDiffStore } from './useDiffStore'

// A side of the comparison, as its store names it.
export type SideName = Parameters<ReturnType<typeof useDiffStore>['receive']>[0]
