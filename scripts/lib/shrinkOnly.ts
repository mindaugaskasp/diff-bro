// The contract every baseline shares: an entry permits what exists and nothing more.
export interface KeyDrift {
  readonly added: string[]
  readonly gone: string[]
}

interface CountRow {
  readonly file: string
  readonly allowed: number
  readonly actual: number
}

export interface CountDrift {
  readonly grown: CountRow[]
  readonly shrunk: CountRow[]
}

export function keyDrift(listed: readonly string[], found: readonly string[]): KeyDrift {
  const known = new Set(listed)
  const present = new Set(found)
  return {
    added: found.filter((file) => !known.has(file)),
    gone: listed.filter((file) => !present.has(file))
  }
}

export function countDrift(
  allowed: Readonly<Record<string, number>>,
  measured: Readonly<Record<string, number>>
): CountDrift {
  const files = [...new Set([...Object.keys(allowed), ...Object.keys(measured)])].toSorted()
  const rows = files.map((file) => ({
    file,
    allowed: allowed[file] ?? 0,
    actual: measured[file] ?? 0
  }))
  return {
    grown: rows.filter((row) => row.actual > row.allowed),
    shrunk: rows.filter((row) => row.actual < row.allowed)
  }
}
