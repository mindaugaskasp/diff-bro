import { parseStructured } from './parseStructured'
import type { StructureReaders } from './StructureReaders'

interface Side {
  readonly name?: unknown
  readonly content?: unknown
}

// YAML has no brackets to tell it by, so the file name proposes it and a
// parse confirms it. JSON and XML are told by their own text, which is
// what lets a config with no extension still be known.
const YAML_NAME = /\.(ya?ml)$/iu

const textOf = (held: unknown): string => (typeof held === 'string' ? held : '')

function formatOf(side: Side | null | undefined, readers: StructureReaders): string | null {
  const { content, name } = side ?? {}
  const text = textOf(content)
  const told = readers.detectFormat(text)
  if (told) return told.isValid ? told.kind : null
  if (!YAML_NAME.test(textOf(name))) return null
  return parseStructured(text, 'yaml', readers).ok ? 'yaml' : null
}

// The format both sides are; null when they differ, do not parse, or are
// not structured at all. It is what decides whether a tree comparison is
// offered.
export function structuredKind(
  ...[left, right, readers]: [Side | null | undefined, Side | null | undefined, StructureReaders]
): string | null {
  const format = formatOf(left, readers)
  return format !== null && format === formatOf(right, readers) ? format : null
}
