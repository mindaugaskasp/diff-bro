// The legacy-size ratchet's cores, with no Node or ESLint in them, so tests drive
// them with literals. The runner (scripts/check-structure.mjs) supplies the tree.
// Import cycles moved to dependency-cruiser: scripts/check-architecture.mjs.

/**
 * ESLint reports host-native absolute paths; every key in this guard is a
 * forward-slash repo path, so on Windows the two never meet.
 * @param {string} root      repo root, with or without a trailing separator
 * @param {string} absolute
 * @returns {string}
 */
export function repoRelative(root, absolute) {
  const slashed = (p) => p.replace(/\\/g, '/')
  const base = slashed(root).replace(/\/?$/, '/')
  const full = slashed(absolute)
  return full.startsWith(base) ? full.slice(base.length) : full
}

const beaten = (file, kind, cap, actual) =>
  typeof cap === 'number' && actual < cap ? [{ file, kind, cap, actual }] : []

/**
 * An entry whose file has dropped under its cap has stopped describing anything.
 * Left alone it becomes permanent permission, which is the failure mode the
 * ratchet exists to avoid — so beating a cap requires deleting its entry.
 *
 * @param {Record<string, {fn?: number, file?: number}>} legacy
 * @param {Record<string, {fn: number, file: number}>} measured
 * @returns {{file: string, kind: 'fn'|'file'|'gone', cap: number, actual: number}[]}
 */
export function staleEntries(legacy, measured) {
  const stale = []
  for (const [file, caps] of Object.entries(legacy)) {
    const now = measured[file]
    if (!now) {
      stale.push({ file, kind: 'gone', cap: 0, actual: 0 })
      continue
    }
    stale.push(...beaten(file, 'fn', caps.fn, now.fn), ...beaten(file, 'file', caps.file, now.file))
  }
  return stale
}
