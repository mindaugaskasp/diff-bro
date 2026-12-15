// Several generations, not one. A backup taken on a schedule is eventually
// taken after the corruption it guards against; with a single slot that
// overwrite is the feature failing at the only moment it mattered.
export const KEEP_GENERATIONS = 5
