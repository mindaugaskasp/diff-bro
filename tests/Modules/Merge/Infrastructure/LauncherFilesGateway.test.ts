import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { LAUNCHER_MARK } from '../../../../src/Modules/Merge/Domain/GitTool/launcherMark'
import { LauncherFilesGateway } from '../../../../src/Modules/Merge/Infrastructure/LauncherFilesGateway'

const world = { folder: '' }
const OWN = `#!/bin/sh\n${LAUNCHER_MARK}\nexit 0\n`
const isUnix = process.platform !== 'win32'
const pathOf = (name: string): string => join(world.folder, 'bin', name)
const gateway = (isExecutableSet = true): LauncherFilesGateway =>
  new LauncherFilesGateway(() => isExecutableSet)

beforeEach(() => {
  world.folder = mkdtempSync(join(tmpdir(), 'diffbro-launchers-'))
})
afterEach(() => {
  rmSync(world.folder, { recursive: true, force: true })
})

describe('LauncherFilesGateway', () => {
  it('writes a script into a folder it makes, executable', () => {
    gateway().keepScript(pathOf('diffbro-git'), OWN)
    expect(readFileSync(pathOf('diffbro-git'), 'utf8')).toBe(OWN)
    if (isUnix) expect(statSync(pathOf('diffbro-git')).mode % 0o1000).toBe(0o755)
  })

  it.runIf(isUnix)('sets no executable bit where there is none to set', () => {
    gateway(false).keepScript(pathOf('diffbro-git'), OWN)
    expect(statSync(pathOf('diffbro-git')).mode % 0o1000).not.toBe(0o755)
  })

  it('throws when the script cannot be written', () => {
    writeFileSync(join(world.folder, 'bin'), 'a file where a folder is needed')
    expect(() => {
      gateway().keepScript(pathOf('diffbro-git'), OWN)
    }).toThrow()
  })

  it("calls a path occupied only by a file that is not this app's", () => {
    expect(gateway().isOccupied(pathOf('diffbro-git'))).toBe(false)
    gateway().keepScript(pathOf('diffbro-git'), OWN)
    expect(gateway().isOccupied(pathOf('diffbro-git'))).toBe(false)
    writeFileSync(pathOf('theirs'), '#!/bin/sh\necho theirs\n')
    expect(gateway().isOccupied(pathOf('theirs'))).toBe(true)
    mkdirSync(pathOf('a-folder'))
    expect(gateway().isOccupied(pathOf('a-folder'))).toBe(true)
  })

  it('removes its own launcher, and leaves any other file', () => {
    gateway().keepScript(pathOf('diffbro-git'), OWN)
    writeFileSync(pathOf('theirs'), 'theirs')
    gateway().removeOwn(pathOf('diffbro-git'))
    gateway().removeOwn(pathOf('theirs'))
    gateway().removeOwn(pathOf('never-there'))
    expect(existsSync(pathOf('diffbro-git'))).toBe(false)
    expect(readFileSync(pathOf('theirs'), 'utf8')).toBe('theirs')
  })
})
