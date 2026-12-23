import { appendFileSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import type { ClaudeFiles } from '../Application/Ports/ClaudeFiles'
import type { GrantRecord } from '../Application/Ports/GrantSeal'
import type { ClaudePaths } from './claudePathsOf'
import type { Logged } from '../Application/Ports/Logged'

type Fields = Readonly<Record<string, unknown>>

const OWNER_ONLY = 0o600
const ACTIVITY_SHOWN = 200
const ACTIVITY_TRIM_BYTES = 256 * 1024

function parsedLine(line: string): Fields[] {
  try {
    const entry: unknown = JSON.parse(line)
    return typeof entry === 'object' && entry !== null ? [{ ...entry }] : []
  } catch {
    // A torn line is skipped: the log is appended to by another process.
    return []
  }
}

function loggedOf(entry: Fields): Logged {
  const touched = entry['item']
  return {
    when: Number(entry['at']),
    tool: String(entry['tool']),
    touched: typeof touched === 'string' ? touched : null
  }
}

// The connection's own files: the grant, and the log of what Claude did. Both
// are readable only by their owner. Asked for their place each time.
export class ClaudeFilesGateway implements ClaudeFiles {
  public constructor(private readonly paths: () => ClaudePaths) {}

  public grantRecord(): unknown {
    try {
      return JSON.parse(readFileSync(this.paths().grant, 'utf8'))
    } catch {
      return null
    }
  }

  // Written beside and renamed in, so a reader never sees half a grant.
  public keepGrantRecord(record: GrantRecord): void {
    const path = this.paths().grant
    writeFileSync(`${path}.tmp`, JSON.stringify(record), { mode: OWNER_ONLY })
    renameSync(`${path}.tmp`, path)
  }

  public logActivity({ when, tool, touched }: Logged): void {
    const line = JSON.stringify({ at: when, tool, item: touched })
    const path = this.paths().activity
    appendFileSync(path, `${line}\n`, { mode: OWNER_ONLY })
    if (statSync(path).size > ACTIVITY_TRIM_BYTES) this.keepOnly(path, this.latest(path))
  }

  // The last two hundred, newest first. A log that has grown long is trimmed
  // down to them on the way, as it is on every append.
  public activity(): Logged[] {
    const path = this.paths().activity
    const kept = this.latest(path)
    if (kept.length > 0 && statSync(path).size > ACTIVITY_TRIM_BYTES) this.keepOnly(path, kept)
    return kept.map(loggedOf).toReversed()
  }

  public clearActivity(): void {
    rmSync(this.paths().activity, { force: true })
  }

  private keepOnly(path: string, kept: readonly Fields[]): void {
    const text = kept.map((entry) => `${JSON.stringify(entry)}\n`).join('')
    writeFileSync(path, text, { mode: OWNER_ONLY })
  }

  private latest(path: string): Fields[] {
    try {
      const lines = readFileSync(path, 'utf8').split('\n')
      return lines
        .filter((line) => line !== '')
        .flatMap(parsedLine)
        .slice(-ACTIVITY_SHOWN)
    } catch {
      return []
    }
  }
}
