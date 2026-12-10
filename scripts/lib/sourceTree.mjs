import { readdirSync } from 'node:fs'
import { join } from 'node:path'

/**
 * @param {string} root
 * @param {string[]} dirs      repo-relative
 * @param {string[]} extensions
 * @returns {string[]} repo-relative, forward slashes, sorted
 */
export function filesUnder(root, dirs, extensions) {
  const walk = (dir) =>
    readdirSync(join(root, dir), { withFileTypes: true }).flatMap((entry) => {
      const rel = `${dir}/${entry.name}`
      if (entry.isDirectory()) return walk(rel)
      return extensions.some((ext) => entry.name.endsWith(ext)) ? [rel] : []
    })
  return dirs.flatMap(walk).sort()
}
