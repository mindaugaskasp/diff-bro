// The ceiling on anything a merge decodes: a stage, a working copy scanned
// for its regions. Three decoded copies go to the window while the launcher
// waits on a decision.
export const MAX_MERGE_BYTES = 32 * 1024 * 1024
