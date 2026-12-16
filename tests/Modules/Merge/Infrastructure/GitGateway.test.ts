import type * as ChildProcess from 'node:child_process'
import { execFile, execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, isAbsolute, join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { blobVector } from '../../../../src/Modules/Merge/Domain/Git/blobVector'
import { repositoryRootVector } from '../../../../src/Modules/Merge/Domain/Git/repositoryRootVector'
import { GitGateway } from '../../../../src/Modules/Merge/Infrastructure/GitGateway'
import { repositoryEnv } from '../repositoryEnv.ts'

vi.mock('node:child_process', async (importOriginal) => {
  const real = await importOriginal<typeof ChildProcess>()
  const spied = vi.fn(real.execFile)
  return { ...real, execFile: spied, default: { ...real, execFile: spied } }
})

const world = { folder: '' }
const AUTHOR = {
  GIT_AUTHOR_NAME: 'T',
  GIT_AUTHOR_EMAIL: 't@e',
  GIT_COMMITTER_NAME: 'T',
  GIT_COMMITTER_EMAIL: 't@e'
}
const BYTES = Uint8Array.from([0xff, 0x00, 0xfe, 0x41])

beforeEach(() => {
  world.folder = mkdtempSync(join(tmpdir(), 'diffbro-git-gateway-'))
  const git = (...args: string[]): void => {
    execFileSync('git', args, {
      cwd: world.folder,
      env: repositoryEnv(AUTHOR),
      stdio: 'ignore'
    })
  }
  git('init', '-q', '-b', 'main')
  writeFileSync(join(world.folder, 'blob.bin'), BYTES)
  git('add', '.')
  git('commit', '-qm', 'one')
})
afterEach(() => {
  rmSync(world.folder, { recursive: true, force: true })
  delete process.env['GIT_DIR']
})

describe('GitGateway', () => {
  it('answers what git printed', async () => {
    const ran = await new GitGateway().run(repositoryRootVector(), world.folder)
    expect(ran).toMatchObject({ isDone: true, complaint: '' })
    expect(ran.output.trim().endsWith(basename(world.folder))).toBe(true)
  })

  it('answers a failure with what git complained of, and never rejects', async () => {
    const outside = mkdtempSync(join(tmpdir(), 'diffbro-no-repo-'))
    try {
      const ran = await new GitGateway().run(repositoryRootVector(), outside)
      expect(ran).toMatchObject({ isDone: false, output: '' })
      expect(ran.complaint).toMatch(/not a git repository/i)
      expect(ran.complaint).toBe(ran.complaint.trim())
    } finally {
      rmSync(outside, { recursive: true, force: true })
    }
  })

  it('answers a folder that is not there as a failure', async () => {
    const ran = await new GitGateway().run(repositoryRootVector(), join(world.folder, 'missing'))
    expect(ran.isDone).toBe(false)
    expect(ran.complaint).not.toBe('')
  })

  it('does not hand git a GIT_DIR it was launched with', async () => {
    process.env['GIT_DIR'] = '/nowhere/at/all'
    expect((await new GitGateway().run(repositoryRootVector(), world.folder)).isDone).toBe(true)
  })

  it('runs git by an absolute path, never a bare name Windows would look for in the repository', async () => {
    vi.mocked(execFile).mockClear()
    const gateway = new GitGateway()
    await gateway.run(repositoryRootVector(), world.folder)
    await gateway.runBytes(blobVector('HEAD', 'blob.bin'), world.folder)
    const programs = vi.mocked(execFile).mock.calls.map(([program]) => program)
    expect(programs).toHaveLength(2)
    for (const program of programs) expect(isAbsolute(program)).toBe(true)
  })

  it('runs nothing when PATH holds no git', async () => {
    vi.mocked(execFile).mockClear()
    vi.stubEnv('PATH', tmpdir())
    const gateway = new GitGateway()
    expect(await gateway.run(repositoryRootVector(), world.folder)).toEqual({
      isDone: false,
      output: '',
      complaint: 'git was not found on PATH'
    })
    expect(await gateway.runBytes(blobVector('HEAD', 'blob.bin'), world.folder)).toEqual({
      isDone: false,
      bytes: new Uint8Array(0)
    })
    expect(execFile).not.toHaveBeenCalled()
    vi.unstubAllEnvs()
  })

  it('hands a blob back as the bytes it holds', async () => {
    const gateway = new GitGateway()
    const read = await gateway.runBytes(blobVector('HEAD', 'blob.bin'), world.folder)
    expect(read.isDone).toBe(true)
    expect(Buffer.from(read.bytes)).toEqual(Buffer.from(BYTES))
    const missing = await gateway.runBytes(blobVector('HEAD', 'gone.bin'), world.folder)
    expect(missing).toEqual({ isDone: false, bytes: new Uint8Array(0) })
  })
})
