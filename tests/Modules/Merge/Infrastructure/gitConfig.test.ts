import type * as ChildProcess from 'node:child_process'
import { execFile } from 'node:child_process'
import { tmpdir } from 'node:os'
import { isAbsolute } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { gitConfig } from '../../../../src/Modules/Merge/Infrastructure/gitConfig'

vi.mock('node:child_process', async (importOriginal) => {
  const real = await importOriginal<typeof ChildProcess>()
  const spied = vi.fn(real.execFile)
  return { ...real, execFile: spied, default: { ...real, execFile: spied } }
})

describe('gitConfig', () => {
  it('runs git by an absolute path and answers what it printed', async () => {
    const ran = await gitConfig(['--version'])
    expect(ran.isDone).toBe(true)
    expect(ran.output).toMatch(/^git version/)
    const programs = vi.mocked(execFile).mock.calls.map(([program]) => program)
    expect(programs).toHaveLength(1)
    for (const program of programs) expect(isAbsolute(program)).toBe(true)
  })

  it('runs nothing when PATH holds no git', async () => {
    vi.mocked(execFile).mockClear()
    vi.stubEnv('PATH', tmpdir())
    expect(await gitConfig(['--version'])).toEqual({ isDone: false, output: '' })
    expect(execFile).not.toHaveBeenCalled()
    vi.unstubAllEnvs()
  })
})
