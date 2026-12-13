import { err } from '../../../../Shared/Kernel/err'
import { ok } from '../../../../Shared/Kernel/ok'
import type { Result } from '../../../../Shared/Kernel/Result'
import type { StructureReaders } from './StructureReaders'
import { xmlTree } from './xmlTree'

// An anchor bomb expands geometrically, so the alias budget is what keeps
// a hostile file from taking the window down with it.
const YAML_LIMITS = { maxAliasCount: 100 }

function xmlRead(text: string, readers: StructureReaders): unknown {
  const read = readers.parseXml(text)
  if ('error' in read) throw new Error(read.error)
  return { [read.root.name]: xmlTree(read.root) }
}

type Read = (text: string, readers: StructureReaders) => unknown

const READS: ReadonlyMap<string, Read> = new Map<string, Read>([
  ['json', (text): unknown => JSON.parse(text)],
  ['yaml', (text, readers): unknown => readers.parseYaml(text, YAML_LIMITS) ?? null],
  ['xml', xmlRead]
])

// A structured text as the plain tree it holds, or why it could not be
// read.
export function parseStructured(
  ...[text, kind, readers]: [unknown, string, StructureReaders]
): Result<unknown, string> {
  const read = READS.get(kind)
  if (!read) return err(`Unsupported format: ${kind}`)
  try {
    return ok(read(typeof text === 'string' ? text : '', readers))
  } catch (fault) {
    return err(fault instanceof Error ? fault.message : String(fault))
  }
}
