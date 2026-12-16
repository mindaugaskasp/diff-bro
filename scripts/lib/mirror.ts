// D25: tests/ mirrors src/.
export interface UntestedClass {
  readonly source: string
  readonly test: string
}

const CLASS = /^export\s+(?:abstract\s+)?class\s+\w+/m

export const mirroredTest = (source: string): string =>
  source.replace(/^src\//, 'tests/').replace(/\.ts$/, '.test.ts')

export function untestedClasses(
  sources: readonly string[],
  read: (file: string) => string,
  exists: (file: string) => boolean
): UntestedClass[] {
  return sources
    .filter((source) => CLASS.test(read(source)))
    .map((source) => ({ source, test: mirroredTest(source) }))
    .filter(({ test }) => !exists(test))
}
