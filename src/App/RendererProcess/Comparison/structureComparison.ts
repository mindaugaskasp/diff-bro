import { parse as parseYaml } from 'yaml'
import {
  type StructureReaders,
  structuredKind,
  structurePairDiff
} from '../../../Modules/Comparison/renderer'
import { detectTextFormat, parseXml } from '../../../Modules/TextTools/renderer'

// The app's own parsers, as the structure comparison reads with them.
const structureReaders: StructureReaders = {
  parseYaml,
  parseXml,
  detectFormat: detectTextFormat
}

type Side = Parameters<typeof structuredKind>[0]
type Loaded = Parameters<typeof structurePairDiff>[0][number]

// The structured format both sides are, or null.
export const structuredFormatOf = (left: Side, right: Side): string | null =>
  structuredKind(left, right, structureReaders)

// Both sides compared as trees in that format, or null.
export const structurePair = (
  ...[left, right, kind]: [Loaded, Loaded, string | null]
): ReturnType<typeof structurePairDiff> => structurePairDiff([left, right], kind, structureReaders)
