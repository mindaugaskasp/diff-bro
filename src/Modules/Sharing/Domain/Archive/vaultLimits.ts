// A restored bundle is sealed again one diff at a time, so an uncapped one
// is an unbounded write loop.
export const VAULT_LIMITS = { diffs: 5000, nameBytes: 512, tagsPerDiff: 20 }
