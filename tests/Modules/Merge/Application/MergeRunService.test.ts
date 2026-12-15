import { describe, expect, it } from 'vitest'
import {
  CONFLICT,
  ROOT,
  bytesOf,
  conflictedWorld,
  diskText,
  newWorld,
  servicesOver
} from './mergeWorld'

const FIRST = `${ROOT}/a.txt`
const SECOND = `${ROOT}/b.txt`
const verdictsOf = (world: { verdicts: [string, string][] }): string[] =>
  world.verdicts.map(([path, verdict]) => `${path.slice(ROOT.length + 1)}=${verdict}`)

describe('MergeRunService', () => {
  it('shows a launch its sides, the list and its place in it', async () => {
    const world = conflictedWorld()
    const { run, launch } = servicesOver(world)
    expect(await run.launch(SECOND)).toEqual({
      kind: 'shown',
      shown: {
        name: 'merge',
        fileName: 'b.txt',
        content: CONFLICT,
        ours: 'ours b.txt\n',
        theirs: 'theirs b.txt\n',
        base: 'base\n',
        oursName: 'main',
        theirsName: 'feature',
        conflicts: [
          { name: 'a.txt', dir: '', tally: 1, state: 'open' },
          { name: 'b.txt', dir: '', tally: 1, state: 'open' }
        ],
        at: 1,
        position: 2,
        total: 2
      }
    })
    expect(launch.pending()).toBe(SECOND)
  })

  it.each([
    ['is missing', null, 'cliErrors.merge-unreadable'],
    ['is binary', Uint8Array.from([0x3c, 0x00]), 'cliErrors.merge-binary'],
    ['holds no conflict', bytesOf('nothing to decide\n'), 'cliErrors.merge-no-conflicts']
  ])('refuses a file that %s, and arms nothing', async (...[, bytes, key]) => {
    const world = conflictedWorld()
    if (bytes) world.disk.set(FIRST, bytes)
    else world.disk.delete(FIRST)
    const { run, launch } = servicesOver(world)
    expect(await run.launch(FIRST)).toEqual({ kind: 'refused', key })
    expect(launch.pending()).toBeNull()
    expect(world.verdicts).toEqual([])
  })

  it('shows a file outside any repository with no list, and forgets the run before it', async () => {
    const world = conflictedWorld()
    const { run, walk, answers } = servicesOver(world)
    await run.launch(FIRST)
    await answers.openAt(1)
    world.root = ''
    world.disk.set('/tmp/loose.txt', bytesOf(CONFLICT))
    expect(await run.launch('/tmp/loose.txt')).toEqual({
      kind: 'shown',
      shown: { name: 'merge', fileName: 'loose.txt', content: CONFLICT, conflicts: [], at: -1 }
    })
    expect(walk.rows()).toEqual([])
    expect(answers.openRel()).toBeNull()
    expect(await run.save('typed\n')).toEqual({ ok: true, value: { path: '/tmp/loose.txt' } })
    expect(diskText(world, SECOND)).toBe(CONFLICT)
  })

  it('releases a launch for a file already answered, before it looks for markers', async () => {
    const world = conflictedWorld()
    const { run, launch } = servicesOver(world)
    await run.launch(FIRST)
    await run.take(1, 'ours')
    expect(await run.launch(SECOND)).toEqual({ kind: 'released' })
    expect(verdictsOf(world)).toEqual(['b.txt.diffbro-merge-done=written'])
    expect(launch.pending()).toBe(FIRST)
  })

  it("saves the launch's file through the launch, and marks its row", async () => {
    const world = conflictedWorld()
    const { run, walk } = servicesOver(world)
    await run.launch(FIRST)
    expect(await run.save('resolved\n')).toEqual({ ok: true, value: { path: FIRST } })
    expect(walk.placeOf('a.txt').isResolved).toBe(true)
    expect(verdictsOf(world)).toEqual(['a.txt.diffbro-merge-done=written'])
    expect(await run.save('again\n')).toEqual({ ok: false, error: 'no-merge' })
  })

  it('saves a row opened out of order without a path, and leaves the launch waiting', async () => {
    const world = conflictedWorld()
    const { run, answers, launch } = servicesOver(world)
    await run.launch(FIRST)
    await answers.openAt(1)
    expect(await run.save('resolved b\n')).toEqual({ ok: true, value: { path: null } })
    expect(diskText(world, SECOND)).toBe('resolved b\n')
    expect(world.verdicts).toEqual([])
    expect(launch.pending()).toBe(FIRST)
  })

  it("saves through the launch when the open row is the launch's own", async () => {
    const world = conflictedWorld()
    const { run, answers } = servicesOver(world)
    await run.launch(FIRST)
    await answers.openAt(0)
    expect(await run.save('resolved\n')).toEqual({ ok: true, value: { path: FIRST } })
    expect(answers.openRel()).toBeNull()
    expect(verdictsOf(world)).toEqual(['a.txt.diffbro-merge-done=written'])
  })

  it('declines the launch, and ends the walk', async () => {
    const world = conflictedWorld()
    const { run, walk } = servicesOver(world)
    await run.launch(FIRST)
    expect(run.cancel()).toEqual({ ok: true, value: null })
    expect(verdictsOf(world)).toEqual(['a.txt.diffbro-merge-done=cancelled'])
    expect(walk.rows()).toEqual([])
    expect(run.cancel()).toEqual({ ok: false, error: 'no-merge' })
  })

  it('backs out of a row opened out of order without declining anything', async () => {
    const world = conflictedWorld()
    const { run, answers, walk, launch } = servicesOver(world)
    await run.launch(FIRST)
    await answers.openAt(1)
    expect(run.cancel()).toEqual({ ok: true, value: null })
    expect(world.verdicts).toEqual([])
    expect(walk.rows()).toHaveLength(2)
    expect(launch.pending()).toBe(FIRST)
  })

  it("spends the launch when the launch's own row is answered whole", async () => {
    const world = conflictedWorld()
    const { run, launch } = servicesOver(world)
    await run.launch(FIRST)
    expect(await run.take(0, 'theirs')).toEqual({ ok: true, value: { isCurrent: true } })
    expect(diskText(world, FIRST)).toBe('theirs a.txt\n')
    expect(verdictsOf(world)).toEqual(['a.txt.diffbro-merge-done=written'])
    expect(launch.pending()).toBeNull()
  })

  it('takes ours for any side that is not theirs, and says why a row was not taken', async () => {
    const world = conflictedWorld()
    const { run } = servicesOver(world)
    await run.launch(FIRST)
    expect(await run.take(1, 'mine')).toEqual({ ok: true, value: { isCurrent: false } })
    expect(diskText(world, SECOND)).toBe('ours b.txt\n')
    expect(await run.take(9, 'ours')).toEqual({ ok: false, error: 'gone' })
    expect(world.verdicts).toEqual([])
  })

  it('shows a launch no place in the list when git calls nothing unmerged', async () => {
    const world = conflictedWorld()
    world.unmerged = []
    expect(await servicesOver(world).run.launch(FIRST)).toEqual({
      kind: 'shown',
      shown: {
        name: 'merge',
        fileName: 'a.txt',
        content: CONFLICT,
        ours: 'ours a.txt\n',
        theirs: 'theirs a.txt\n',
        base: 'base\n',
        oursName: 'main',
        theirsName: 'feature',
        conflicts: [],
        at: -1
      }
    })
  })

  it('answers nothing before any launch', async () => {
    const { run } = servicesOver(newWorld())
    expect(await run.save('x')).toEqual({ ok: false, error: 'no-merge' })
    expect(run.cancel()).toEqual({ ok: false, error: 'no-merge' })
    expect(await run.take(0, 'ours')).toEqual({ ok: false, error: 'gone' })
  })
})
