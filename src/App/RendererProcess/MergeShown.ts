import type { useMergeStore } from './useMergeStore'

// What main hands the window for a merge, as the merge store reads it.
export type MergeShown = Parameters<ReturnType<typeof useMergeStore>['begin']>[0]
