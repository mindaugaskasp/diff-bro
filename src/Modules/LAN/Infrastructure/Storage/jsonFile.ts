import { readFileSync, renameSync, writeFileSync } from 'node:fs'

const OWNER_ONLY = 0o600

function parsedAt(file: string): unknown {
  try {
    return JSON.parse(readFileSync(file, 'utf8'))
  } catch {
    return undefined
  }
}

// Written beside and renamed in, so a reader never sees half a file.
function keepAt(file: string, kept: unknown): void {
  writeFileSync(`${file}.tmp`, JSON.stringify(kept), { mode: OWNER_ONLY })
  renameSync(`${file}.tmp`, file)
}

// A small JSON file, readable only by its owner. One that is missing or does
// not parse reads as undefined.
export const jsonFile = { parsedAt, keepAt }
