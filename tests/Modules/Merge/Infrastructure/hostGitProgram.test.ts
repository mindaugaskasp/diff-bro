import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { delimiter, isAbsolute, join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { hostGitProgram } from '../../../../src/Modules/Merge/Infrastructure/hostGitProgram'

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('hostGitProgram', () => {
  it('finds this machine’s git by an absolute path', () => {
    const found = hostGitProgram()
    expect(found).not.toBeNull()
    expect(isAbsolute(found ?? '')).toBe(true)
  })

  it('passes over a folder named git and a folder that is not there', () => {
    const folder = mkdtempSync(join(tmpdir(), 'diffbro-no-git-'))
    try {
      mkdirSync(join(folder, 'git'))
      vi.stubEnv('PATH', [folder, join(folder, 'missing')].join(delimiter))
      expect(hostGitProgram()).toBeNull()
    } finally {
      rmSync(folder, { recursive: true, force: true })
    }
  })
})
