import { mkdtempSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { ToolPorts } from '../../../../src/Modules/Merge/Application/GitToolService'
import { toolPorts } from '../../../../src/Modules/Merge/Infrastructure/toolPorts'

const world = { folder: '' }
const EXECUTABLE_BITS = 0o111
const GIT = (): Promise<{ isDone: boolean; output: string }> =>
  Promise.resolve({ isDone: true, output: '' })

const portsOn = (platform: string, entry: string | null = null): ToolPorts =>
  toolPorts(
    {
      installing: () => ({ home: '/home/me', platform, executable: '/opt/diffbro', entry }),
      isRegisterConfirmed: () => Promise.resolve(true),
      leftoversFolder: () => world.folder
    },
    GIT
  )

function executableBitsOf(platform: string): number {
  const path = join(world.folder, platform, 'diffbro-git')
  portsOn(platform).files.keepScript(path, '#!/bin/sh\n')
  return statSync(path).mode & EXECUTABLE_BITS
}

beforeEach(() => {
  world.folder = mkdtempSync(join(tmpdir(), 'diffbro-tool-ports-'))
})
afterEach(() => {
  rmSync(world.folder, { recursive: true, force: true })
})

describe('toolPorts', () => {
  it('places the launchers for the machine and names what they launch', () => {
    expect(portsOn('linux', '/app/main.js').place()).toEqual({
      diffLauncher: '/home/me/.local/bin/diffbro-git',
      mergeLauncher: '/home/me/.local/bin/diffbro-git-merge',
      executable: '/opt/diffbro',
      entry: '/app/main.js'
    })
    expect(portsOn('win32').place().diffLauncher).toBe(
      String.raw`\home\me\AppData\Local\DiffBro\bin\diffbro-git`
    )
  })

  it('configures git with the vector it is given', async () => {
    expect(await portsOn('linux').configure(['--version'])).toEqual({ isDone: true, output: '' })
  })

  it.skipIf(process.platform === 'win32')(
    'marks a launcher executable on a unix machine, and not one made for Windows',
    () => {
      expect(executableBitsOf('linux')).toBe(EXECUTABLE_BITS)
      expect(executableBitsOf('win32')).toBe(0)
    }
  )
})
