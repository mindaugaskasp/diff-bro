import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DRAFT_FILE_NAME } from './draftFileName'
import { DRAFT_PREFIX } from './draftPrefix'

const OWNER_ONLY = 0o600

// How a draft typed in the asking process reaches the app already running: as
// a file, with only its path in the single-instance payload. Chromium's POSIX
// singleton mis-sizes that payload, and a body in it killed the app it was
// handed to. The body is snippet plaintext in a shared directory for as long as
// the hand-off takes, so its owner alone reads it.
export function stageDraft(draft: unknown): string {
  const path = join(mkdtempSync(join(tmpdir(), DRAFT_PREFIX)), DRAFT_FILE_NAME)
  writeFileSync(path, JSON.stringify(draft), { mode: OWNER_ONLY })
  return path
}
