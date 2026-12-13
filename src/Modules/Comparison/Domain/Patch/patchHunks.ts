export interface PatchHunk {
  readonly oldStart: number
  // Each with its sign: kept, removed or added.
  readonly lines: string[]
}

const HUNK_HEADER = /^@@ -(\d+)(?:,\d+)? \+\d+(?:,\d+)? @@/u
const BODY_LINE = /^[ +-]/u

// The hunks of a unified diff. The file headers and anything before the
// first hunk are passed over. An empty kept line is one space, so a bare
// empty line is no part of a hunk.
export function patchHunks(patch: string): PatchHunk[] {
  const hunks: PatchHunk[] = []
  for (const line of patch.split('\n')) {
    const start = HUNK_HEADER.exec(line)?.[1]
    if (start !== undefined) hunks.push({ oldStart: Number(start), lines: [] })
    else if (BODY_LINE.test(line)) hunks.at(-1)?.lines.push(line)
  }
  return hunks
}
