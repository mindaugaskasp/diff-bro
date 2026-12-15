import { describe, expect, it } from 'vitest'
import { ConflictWalkService } from '../../../../src/Modules/Merge/Application/ConflictWalkService'
import type { Git } from '../../../../src/Modules/Merge/Application/Ports/Git'
import {
  CONFLICT,
  ROOT,
  type World,
  bytesOf,
  conflictedWorld,
  filesOver,
  gitOver,
  newWorld,
  servicesOver
} from './mergeWorld'

function unmergedRefusedOver(world: World): Git {
  const git = gitOver(world)
  const refused = { isDone: false, output: '', complaint: 'fatal: index file corrupt' }
  return {
    ...git,
    run: (vector, folder) =>
      vector.includes('--diff-filter=U') ? Promise.resolve(refused) : git.run(vector, folder)
  }
}

const OPEN = (name: string): object => ({ name, dir: '', tally: 1, state: 'open' })

describe('ConflictWalkService', () => {
  it('finds a file where git spells it', async () => {
    const { walk } = servicesOver(conflictedWorld())
    expect(await walk.locate(`${ROOT}/a.txt`)).toEqual({ root: ROOT, rel: 'a.txt' })
  })

  it('computes the place of a file git does not track', async () => {
    const world = conflictedWorld()
    world.untracked.add(`${ROOT}/new/c.txt`)
    expect(await servicesOver(world).walk.locate(`${ROOT}/new/c.txt`)).toEqual({
      root: ROOT,
      rel: 'new/c.txt'
    })
  })

  it('finds nothing outside a repository, or for a place that leaves it', async () => {
    const outside = { ...newWorld(), root: '' }
    expect(await servicesOver(outside).walk.locate('/tmp/x.txt')).toBeNull()
    const world = newWorld()
    world.untracked.add(`${ROOT}/../out.txt`)
    expect(await servicesOver(world).walk.locate(`${ROOT}/../out.txt`)).toBeNull()
  })

  it('lists what git calls unmerged, without a path', async () => {
    const world = conflictedWorld(['a.txt', 'src/b.txt'])
    const { walk } = servicesOver(world)
    expect(walk.rows()).toEqual([])
    await walk.begin(ROOT)
    expect(walk.rows()).toEqual([
      OPEN('a.txt'),
      { name: 'b.txt', dir: 'src', tally: 1, state: 'open' }
    ])
    expect(JSON.stringify(walk.rows())).not.toContain(ROOT)
  })

  it('leaves out a path git lists that could leave the repository', async () => {
    const world = conflictedWorld()
    world.unmerged = ['a.txt', '../out.txt']
    const { walk } = servicesOver(world)
    await walk.begin(ROOT)
    expect(walk.rows()).toEqual([OPEN('a.txt')])
  })

  it('says where a file sits and whether it was answered', async () => {
    const { walk } = servicesOver(conflictedWorld())
    await walk.begin(ROOT)
    expect(walk.placeOf('b.txt')).toEqual({ index: 1, isResolved: false })
    expect(walk.placeOf('gone.txt')).toEqual({ index: -1, isResolved: false })
    walk.markResolved('b.txt')
    expect(walk.placeOf('b.txt')).toEqual({ index: 1, isResolved: true })
    expect(walk.rows()[1]).toEqual({ name: 'b.txt', dir: '', tally: 0, state: 'done' })
  })

  it('marks nothing when no walk is under way, or no file is named', async () => {
    const { walk } = servicesOver(conflictedWorld())
    walk.markResolved('a.txt')
    expect(walk.placeOf('a.txt')).toEqual({ index: -1, isResolved: false })
    await walk.begin(ROOT)
    walk.markResolved(null)
    expect(walk.rows().map((row) => row.state)).toEqual(['open', 'open'])
  })

  it('remembers what was answered across launches of one repository, and not of another', async () => {
    const world = conflictedWorld()
    const { walk } = servicesOver(world)
    await walk.begin(ROOT)
    walk.markResolved('a.txt')
    await walk.begin(ROOT)
    expect(walk.rows()[0]).toMatchObject({ state: 'done' })
    world.disk.set('/other/a.txt', bytesOf(CONFLICT))
    await walk.begin('/other')
    expect(walk.rows()[0]).toMatchObject({ state: 'open' })
  })

  it('forgets everything when the walk ends', async () => {
    const { walk } = servicesOver(conflictedWorld())
    await walk.begin(ROOT)
    walk.end()
    expect(walk.rows()).toEqual([])
    expect(await walk.verifiedEntry(0)).toBeNull()
  })

  it('checks a row again when it is used', async () => {
    const world = conflictedWorld()
    const { walk } = servicesOver(world)
    await walk.begin(ROOT)
    expect(await walk.verifiedEntry(1)).toMatchObject({ rel: 'b.txt', root: ROOT })
    world.unmerged = ['a.txt']
    expect(await walk.verifiedEntry(1)).toBeNull()
    expect(await walk.verifiedEntry(0)).toMatchObject({ rel: 'a.txt' })
  })

  it('lists nothing, and verifies no row, when git cannot say what is unmerged', async () => {
    const world = conflictedWorld()
    const walk = new ConflictWalkService(unmergedRefusedOver(world), filesOver(world))
    await walk.begin(ROOT)
    expect(walk.rows()).toEqual([])
    expect(walk.placeOf('a.txt')).toEqual({ index: -1, isResolved: false })
  })

  it.each([[-1], [2], ['0'], [null], [0.5]])('has no row for the index %j', async (index) => {
    const { walk } = servicesOver(conflictedWorld())
    await walk.begin(ROOT)
    expect(await walk.verifiedEntry(index)).toBeNull()
  })
})
