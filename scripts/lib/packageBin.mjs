// A package's CLI as a script for process.execPath, never `npx`: on Windows npx
// is a .cmd, which execFile cannot spawn without a shell (see eslintRun.mjs).
// Read from disk rather than require.resolve: a package's `exports` map need not
// expose its own package.json, and dependency-cruiser's does not.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

/**
 * @param {string} packageName   a direct dependency, so hoisted to the top level
 * @param {string} [binName]     defaults to the package name
 * @returns {string} absolute path of the bin script
 */
export function packageBin(packageName, binName = packageName) {
  const home = new URL(`../../node_modules/${packageName}/`, import.meta.url)
  const { bin } = JSON.parse(readFileSync(new URL('package.json', home), 'utf8'))
  return fileURLToPath(new URL(typeof bin === 'string' ? bin : bin[binName], home))
}
