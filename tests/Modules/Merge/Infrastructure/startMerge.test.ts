import { mkdirSync, mkdtempSync, rmSync, utimesSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { LEFTOVER_PREFIX } from '../../../../src/Modules/Merge/Domain/GitTool/leftoverPrefix'
import {
  type MergeModule,
  startMerge
} from '../../../../src/Modules/Merge/Infrastructure/startMerge'

const world = { folder: '' }
const TWO_DAYS_AGO = (Date.now() - 2 * 24 * 3600 * 1000) / 1000

const mergeModule = (): MergeModule =>
  startMerge({
    installing: () => ({ home: world.folder, platform: 'linux', executable: '', entry: null }),
    isRegisterConfirmed: () => Promise.resolve(false),
    leftoversFolder: () => world.folder
  })

beforeEach(() => {
  world.folder = mkdtempSync(join(tmpdir(), 'diffbro-start-merge-'))
})
afterEach(() => {
  rmSync(world.folder, { recursive: true, force: true })
})

describe('startMerge', () => {
  it('answers every merge and git tool channel', () => {
    expect(mergeModule().routes.map(({ channel }) => channel.name)).toEqual([
      'merge:write',
      'merge:cancel',
      'merge:list',
      'merge:take',
      'merge:open',
      'merge:endWalk',
      'git:toolStatus',
      'git:register',
      'git:unregister'
    ])
  })

  it('refuses a launch for a file it cannot read', async () => {
    expect(await mergeModule().launch(join(world.folder, 'gone.txt'))).toEqual({
      kind: 'refused',
      key: 'cliErrors.merge-unreadable'
    })
  })

  // The folder does not exist, so git is never started in it.
  it('reads no revision side in a folder that does not exist', async () => {
    const side = { revision: 'HEAD', relPath: 'a.txt' }
    expect(await mergeModule().fileAt(side, join(world.folder, 'missing'))).toEqual({
      error: 'not-a-repo'
    })
  })

  it("sweeps the diff launcher's stale folders from the folder it is given", () => {
    const stale = join(world.folder, `${LEFTOVER_PREFIX}old`)
    mkdirSync(stale)
    mkdirSync(join(world.folder, `${LEFTOVER_PREFIX}new`))
    utimesSync(stale, TWO_DAYS_AGO, TWO_DAYS_AGO)
    expect(mergeModule().sweepLeftovers()).toBe(1)
  })
})
