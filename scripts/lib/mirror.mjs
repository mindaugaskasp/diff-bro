// D25: tests/ mirrors src/. Pure, so the test drives it with literal trees.

const CLASS = /^export\s+(?:abstract\s+)?class\s+\w+/m

/** @param {string} source  a repo-relative .ts path under src/ */
export const mirroredTest = (source) =>
  source.replace(/^src\//, 'tests/').replace(/\.ts$/, '.test.ts')

/**
 * @param {string[]} sources               repo-relative .ts files under src/
 * @param {(file: string) => string} read
 * @param {(file: string) => boolean} exists
 * @returns {{ source: string, test: string }[]} classes with no test at the mirrored path
 */
export function untestedClasses(sources, read, exists) {
  return sources
    .filter((source) => CLASS.test(read(source)))
    .map((source) => ({ source, test: mirroredTest(source) }))
    .filter(({ test }) => !exists(test))
}
