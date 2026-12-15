import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DRAFT_FILE_NAME } from './draftFileName'
import { DRAFT_PREFIX } from './draftPrefix'

const OWNER_ONLY = 0o600

// A body in the single-instance payload killed the app: Chromium's POSIX singleton mis-sizes it.
export function stageDraft(draft: unknown): string {
  const path = join(mkdtempSync(join(tmpdir(), DRAFT_PREFIX)), DRAFT_FILE_NAME)
  writeFileSync(path, JSON.stringify(draft), { mode: OWNER_ONLY })
  return path
}
