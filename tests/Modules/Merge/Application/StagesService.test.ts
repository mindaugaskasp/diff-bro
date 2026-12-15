import { describe, expect, it } from 'vitest'
import { MAX_MERGE_BYTES } from '../../../../src/Modules/Merge/Domain/ConflictEntry/maxMergeBytes'
import { ROOT, bytesOf, conflictedWorld, servicesOver } from './mergeWorld'

describe('StagesService', () => {
  it('reads the three sides and the two branches', async () => {
    const world = conflictedWorld(['a.txt'])
    expect(await servicesOver(world).stages.stagesOf(ROOT, 'a.txt')).toEqual({
      ours: 'ours a.txt\n',
      theirs: 'theirs a.txt\n',
      base: 'base\n',
      oursName: 'main',
      theirsName: 'feature'
    })
  })

  it.each([[':2:a.txt'], [':3:a.txt']])(
    'gives nothing when the stage %s is missing',
    async (stage) => {
      const world = conflictedWorld(['a.txt'])
      world.shown.delete(stage)
      expect(await servicesOver(world).stages.stagesOf(ROOT, 'a.txt')).toBeNull()
    }
  )

  it.each([
    ['is missing', null],
    ['is not text', Uint8Array.from([0x61, 0x00])]
  ])('has no ancestor when stage one %s', async (...[, bytes]) => {
    const world = conflictedWorld(['a.txt'])
    if (bytes) world.shown.set(':1:a.txt', bytes)
    else world.shown.delete(':1:a.txt')
    expect(await servicesOver(world).stages.stagesOf(ROOT, 'a.txt')).toMatchObject({
      ours: 'ours a.txt\n',
      base: null
    })
  })

  it('gives nothing for a side that is not text, or is past the ceiling', async () => {
    const world = conflictedWorld(['a.txt'])
    world.shown.set(':2:a.txt', Uint8Array.from([0x61, 0x00]))
    expect(await servicesOver(world).stages.stagesOf(ROOT, 'a.txt')).toBeNull()
    world.shown.set(':2:a.txt', new Uint8Array(MAX_MERGE_BYTES + 1).fill(0x61))
    expect(await servicesOver(world).stages.stagesOf(ROOT, 'a.txt')).toBeNull()
    world.shown.set(':2:a.txt', new Uint8Array(MAX_MERGE_BYTES).fill(0x61))
    expect(await servicesOver(world).stages.stagesOf(ROOT, 'a.txt')).not.toBeNull()
  })

  it.each([
    ['main~2', ''],
    ['', ''],
    ['feature/login', 'feature/login'],
    ['-odd', '']
  ])('names the branch git answers %j as %j', async (answered, named) => {
    const world = conflictedWorld(['a.txt'])
    world.branches.set('HEAD', answered)
    world.branches.delete('MERGE_HEAD')
    expect(await servicesOver(world).stages.stagesOf(ROOT, 'a.txt')).toMatchObject({
      oursName: named,
      theirsName: ''
    })
  })

  it('gives nothing for a path that could leave the repository, and runs nothing', async () => {
    const world = conflictedWorld(['a.txt'])
    expect(await servicesOver(world).stages.stagesOf(ROOT, '../out.txt')).toBeNull()
    expect(world.ran).toEqual([])
  })

  it('writes nothing for bytes it only measures', async () => {
    const world = conflictedWorld(['a.txt'])
    const before = [...world.disk.keys()]
    await servicesOver(world).stages.stagesOf(ROOT, 'a.txt')
    expect([...world.disk.keys()]).toEqual(before)
    expect(bytesOf('x')).toHaveLength(1)
  })
})
