import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { isOwnDraftPath } from '../../../../src/Modules/Cli/Infrastructure/isOwnDraftPath'
import { stageDraft } from '../../../../src/Modules/Cli/Infrastructure/stageDraft'
import { takeDraft } from '../../../../src/Modules/Cli/Infrastructure/takeDraft'

const elsewhere = mkdtempSync(join(tmpdir(), 'diffbro-elsewhere-'))

afterAll(() => {
  rmSync(elsewhere, { recursive: true, force: true })
})

describe('isOwnDraftPath', () => {
  it('takes the path a draft is staged at', () => {
    const staged = stageDraft({})
    expect(isOwnDraftPath(staged)).toBe(true)
    takeDraft(staged)
  })

  it('refuses a folder of the right shape that is not in the temp directory', () => {
    const folder = join(elsewhere, 'diffbro-draft-kept')
    mkdirSync(folder)
    const path = join(folder, 'draft.json')
    writeFileSync(path, '{}')
    expect(isOwnDraftPath(path)).toBe(false)
    expect(takeDraft(path)).toBeNull()
    expect(existsSync(path)).toBe(true)
  })

  it('refuses a path that climbs out of the temp directory', () => {
    const climbing = join(tmpdir(), 'diffbro-draft-a', '..', '..', 'diffbro-draft-b', 'draft.json')
    const spelled = `${tmpdir()}/diffbro-draft-a/../../diffbro-draft-b/draft.json`
    expect(isOwnDraftPath(climbing)).toBe(false)
    expect(isOwnDraftPath(spelled)).toBe(false)
  })

  it('refuses a file that only ends in the draft’s name, and what is no path', () => {
    expect(isOwnDraftPath(join(tmpdir(), 'diffbro-draft-a', 'my-draft.json'))).toBe(false)
    expect(isOwnDraftPath(join(tmpdir(), 'diffbro-draft-a', 'nested', 'draft.json'))).toBe(false)
    expect(isOwnDraftPath(7)).toBe(false)
  })
})
