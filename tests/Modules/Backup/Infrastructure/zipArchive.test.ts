import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { zipArchive } from '../../../../src/Modules/Backup/Infrastructure/zipArchive'

let root = ''

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'diffbro-zip-test-'))
})

afterEach(() => {
  rmSync(root, { force: true, recursive: true })
})

describe('zipArchive', () => {
  it('answers with why the file could not be written, and leaves nothing behind', () => {
    const target = join(root, `${'x'.repeat(300)}.zip`)
    const answer = zipArchive({ target, sealed: 'blob', appDirectory: join(root, 'app') })
    expect(answer.ok).toBe(false)
    expect(answer.ok ? '' : answer.error).toMatch(/ENAMETOOLONG|ENOENT|EINVAL/)
    expect(existsSync(target)).toBe(false)
  })
})
