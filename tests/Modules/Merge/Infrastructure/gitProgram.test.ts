import { describe, expect, it } from 'vitest'
import { gitProgram } from '../../../../src/Modules/Merge/Infrastructure/gitProgram'

const filesAt =
  (...present: string[]): ((path: string) => boolean) =>
  (path) =>
    present.includes(path)

describe('gitProgram', () => {
  it('finds git.exe on a Windows PATH, skipping a relative entry that resolves against the repository', () => {
    const found = gitProgram({
      platform: 'win32',
      env: { Path: String.raw`.;tools;C:\Program Files\Git\cmd` },
      isFile: filesAt(
        String.raw`.\git.exe`,
        String.raw`tools\git.exe`,
        String.raw`C:\Program Files\Git\cmd\git.exe`
      )
    })
    expect(found).toBe(String.raw`C:\Program Files\Git\cmd\git.exe`)
  })

  it('takes the first PATH folder that holds git', () => {
    const found = gitProgram({
      platform: 'linux',
      env: { PATH: '/usr/local/bin::/usr/bin:/bin' },
      isFile: filesAt('/usr/bin/git', '/bin/git', 'git')
    })
    expect(found).toBe('/usr/bin/git')
  })

  it('answers null when no absolute PATH folder holds git, rather than a bare name', () => {
    expect(gitProgram({ platform: 'darwin', env: {}, isFile: () => true })).toBeNull()
    expect(
      gitProgram({ platform: 'win32', env: { PATH: String.raw`C:\Windows` }, isFile: () => false })
    ).toBeNull()
  })
})
