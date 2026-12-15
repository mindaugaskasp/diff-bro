// Two paths that differ only in letter case are one file on macOS and Windows and
// two on Linux. Pure, so the test drives it with literal lists.

/**
 * @param {string[]} files  repo-relative paths
 * @returns {string[][]} each group of paths that fold to the same name
 */
export function caseClashes(files) {
  const groups = new Map()
  for (const file of files) {
    const folded = file.toLowerCase()
    groups.set(folded, [...(groups.get(folded) ?? []), file])
  }
  return [...groups.values()].filter((group) => group.length > 1)
}
