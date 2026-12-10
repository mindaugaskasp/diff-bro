// The contract every migration baseline shares: an entry permits what exists and
// nothing more, and an entry that describes nothing has to be deleted.

/**
 * @param {string[]} listed
 * @param {string[]} found
 * @returns {{ added: string[], gone: string[] }}
 */
export function listDrift(listed, found) {
  const known = new Set(listed)
  const present = new Set(found)
  return {
    added: found.filter((file) => !known.has(file)),
    gone: listed.filter((file) => !present.has(file))
  }
}

/**
 * @param {Record<string, number>} allowed
 * @param {Record<string, number>} measured   files with a count of zero are absent
 * @returns {{ grown: {file: string, allowed: number, actual: number}[], shrunk: {file: string, allowed: number, actual: number}[] }}
 */
export function countDrift(allowed, measured) {
  const files = [...new Set([...Object.keys(allowed), ...Object.keys(measured)])].sort()
  const rows = files.map((file) => ({
    file,
    allowed: allowed[file] ?? 0,
    actual: measured[file] ?? 0
  }))
  return {
    grown: rows.filter((row) => row.actual > row.allowed),
    shrunk: rows.filter((row) => row.actual < row.allowed)
  }
}
