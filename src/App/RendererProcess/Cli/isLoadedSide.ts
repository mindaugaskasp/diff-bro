import type { LoadedSide } from '../../../Modules/Comparison/renderer'

const isTextOrAbsent = (found: unknown): boolean => found === undefined || typeof found === 'string'

const FIELD_CHECKS: readonly (readonly [string, (found: unknown) => boolean])[] = [
  ['name', (found): boolean => typeof found === 'string'],
  ['path', (found): boolean => found === null || isTextOrAbsent(found)],
  ['edited', (found): boolean => found === undefined || typeof found === 'boolean'],
  ['error', isTextOrAbsent],
  ['message', isTextOrAbsent],
  ['snippetId', isTextOrAbsent]
]

// A side main read already, whole, as a launch from a git revision carries it.
export function isLoadedSide(found: unknown): found is LoadedSide {
  if (typeof found !== 'object' || found === null) return false
  const fields: Readonly<Record<string, unknown>> = { ...found }
  return FIELD_CHECKS.every(([key, isFit]) => isFit(fields[key]))
}
