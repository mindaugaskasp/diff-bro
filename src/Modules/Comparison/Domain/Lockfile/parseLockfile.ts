import type { Lock, YamlParser } from './Lock'
import { lockfileKind } from './lockfileKind'
import type { LockfileKind } from './lockfileKinds'
import type { ParsedLock } from './ParsedLock'

// A lockfile is untrusted input. Past this many entries it is not being
// read as a dependency list, and a window should not try to lay one out.
const MAX_PACKAGES = 50_000

function parsedBy(
  ...[kind, text, parseYaml]: [LockfileKind, string, YamlParser]
): ParsedLock | null {
  try {
    return kind.parse(text, parseYaml)
  } catch {
    return null
  }
}

// A file's text as the dependency set it describes; the name decides the
// format. Null when the file is no lockfile, or is one that does not parse
// or holds no package: the caller keeps the text view. No package manager
// is run and no registry is asked: everything said comes out of the file.
export function parseLockfile(
  ...[text, fileName, parseYaml]: [unknown, unknown, YamlParser]
): Lock | null {
  const kind = lockfileKind(fileName)
  const parsed = kind && typeof text === 'string' ? parsedBy(kind, text, parseYaml) : null
  if (!kind || !parsed || parsed.packages.length === 0) return null
  return {
    kind: kind.kind,
    packages: parsed.packages.slice(0, MAX_PACKAGES),
    hasDirectSplit: parsed.hasDirectSplit,
    isTruncated: parsed.packages.length > MAX_PACKAGES
  }
}
