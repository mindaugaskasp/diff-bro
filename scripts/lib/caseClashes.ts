// Two paths that differ only in letter case are one file on macOS and Windows and two on Linux.
export function caseClashes(files: readonly string[]): string[][] {
  const groups = new Map<string, string[]>()
  for (const file of files) {
    const folded = file.toLowerCase()
    groups.set(folded, [...(groups.get(folded) ?? []), file])
  }
  return [...groups.values()].filter((group) => group.length > 1)
}
