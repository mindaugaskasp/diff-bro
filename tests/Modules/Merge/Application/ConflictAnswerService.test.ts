import { describe, expect, it } from 'vitest'
import { MAX_MERGE_BYTES } from '../../../../src/Modules/Merge/Domain/ConflictEntry/maxMergeBytes'
import {
  CONFLICT,
  ROOT,
  type Services,
  type World,
  bytesOf,
  conflictedWorld,
  diskText,
  servicesOver
} from './mergeWorld'

async function walking(world: World = conflictedWorld()): Promise<Services & { world: World }> {
  const services = servicesOver(world)
  await services.walk.begin(ROOT)
  return { ...services, world }
}

describe('ConflictAnswerService', () => {
  it.each([
    ['ours', 'ours b.txt\n'],
    ['theirs', 'theirs b.txt\n']
  ] as const)('writes %s over a row, as the bytes the index holds', async (side, written) => {
    const { answers, walk, world } = await walking()
    expect(await answers.takeSide(1, side)).toEqual({ ok: true, value: 'b.txt' })
    expect(diskText(world, `${ROOT}/b.txt`)).toBe(written)
    expect(walk.placeOf('b.txt').isResolved).toBe(true)
    expect(world.ran.at(-1)?.at(-1)).toBe(side === 'ours' ? ':2:b.txt' : ':3:b.txt')
  })

  it('writes bytes that are no text unchanged', async () => {
    const world = conflictedWorld()
    const side = Uint8Array.from([0xff, 0x00, 0xfe])
    world.shown.set(':3:b.txt', side)
    const { answers } = await walking(world)
    await answers.takeSide(1, 'theirs')
    expect(world.disk.get(`${ROOT}/b.txt`)).toEqual(side)
  })

  it('answers nothing for a row that is gone, a side that cannot be read, or one too big', async () => {
    const world = conflictedWorld()
    const { answers } = await walking(world)
    expect(await answers.takeSide(5, 'ours')).toEqual({ ok: false, error: 'gone' })
    world.shown.delete(':2:a.txt')
    expect(await answers.takeSide(0, 'ours')).toEqual({ ok: false, error: 'unreadable' })
    world.shown.set(':2:a.txt', new Uint8Array(MAX_MERGE_BYTES + 1))
    expect(await answers.takeSide(0, 'ours')).toEqual({ ok: false, error: 'unreadable' })
    expect(diskText(world, `${ROOT}/a.txt`)).toBe(CONFLICT)
  })

  it('says why a side could not be written, and leaves the row open', async () => {
    const world = conflictedWorld()
    world.unwritable.add(`${ROOT}/a.txt`)
    const { answers, walk } = await walking(world)
    expect(await answers.takeSide(0, 'ours')).toEqual({ ok: false, error: `EACCES: ${ROOT}/a.txt` })
    expect(walk.placeOf('a.txt').isResolved).toBe(false)
  })

  it('opens a row with its sides and where it sits, and remembers it is open', async () => {
    const { answers } = await walking()
    expect(answers.openRel()).toBeNull()
    expect(await answers.openAt(1)).toEqual({
      ok: true,
      value: {
        fileName: 'b.txt',
        content: CONFLICT,
        position: 2,
        total: 2,
        ours: 'ours b.txt\n',
        theirs: 'theirs b.txt\n',
        base: 'base\n',
        oursName: 'main',
        theirsName: 'feature'
      }
    })
    expect(answers.openRel()).toBe('b.txt')
    answers.clearOpen()
    expect(answers.openRel()).toBeNull()
  })

  it('opens a row without sides when the index cannot give them', async () => {
    const world = conflictedWorld()
    world.shown.delete(':3:b.txt')
    const { answers } = await walking(world)
    expect(await answers.openAt(1)).toEqual({
      ok: true,
      value: { fileName: 'b.txt', content: CONFLICT, position: 2, total: 2 }
    })
  })

  it.each([
    ['is no row', (): void => undefined, 7],
    [
      'holds no markers',
      (world: World): void => void world.disk.set(`${ROOT}/a.txt`, bytesOf('done\n')),
      0
    ],
    [
      'is not text',
      (world: World): void => void world.disk.set(`${ROOT}/a.txt`, Uint8Array.from([0])),
      0
    ]
  ])('opens nothing that %s', async (...[, arrange, index]) => {
    const world = conflictedWorld()
    arrange(world)
    const { answers } = await walking(world)
    expect(await answers.openAt(index)).toEqual({ ok: false, error: 'blocked' })
    expect(answers.openRel()).toBeNull()
  })

  it('opens nothing that turned binary after it was listed', async () => {
    const { answers, world } = await walking()
    world.disk.set(`${ROOT}/a.txt`, Uint8Array.from([0x3c, 0x00]))
    expect(await answers.openAt(0)).toEqual({ ok: false, error: 'blocked' })
    world.disk.delete(`${ROOT}/a.txt`)
    expect(await answers.openAt(0)).toEqual({ ok: false, error: 'blocked' })
  })

  it('writes the open row, marks it done and closes it', async () => {
    const { answers, walk, world } = await walking()
    await answers.openAt(1)
    expect(await answers.writeOpen('resolved\n')).toEqual({ ok: true, value: null })
    expect(diskText(world, `${ROOT}/b.txt`)).toBe('resolved\n')
    expect(walk.placeOf('b.txt').isResolved).toBe(true)
    expect(answers.openRel()).toBeNull()
    expect(await answers.writeOpen('again\n')).toEqual({ ok: false, error: 'no-merge' })
  })

  it('writes nothing with no row open, or for what is not text', async () => {
    const { answers, world } = await walking()
    expect(await answers.writeOpen('text\n')).toEqual({ ok: false, error: 'no-merge' })
    await answers.openAt(1)
    expect(await answers.writeOpen(7)).toEqual({ ok: false, error: 'no-merge' })
    expect(diskText(world, `${ROOT}/b.txt`)).toBe(CONFLICT)
    expect(answers.openRel()).toBe('b.txt')
  })

  it('writes nothing to a row git stopped calling unmerged, or one that cannot be written', async () => {
    const { answers, world } = await walking()
    await answers.openAt(1)
    world.unmerged = ['a.txt']
    expect(await answers.writeOpen('text\n')).toEqual({ ok: false, error: 'gone' })
    world.unmerged = ['a.txt', 'b.txt']
    world.unwritable.add(`${ROOT}/b.txt`)
    expect(await answers.writeOpen('text\n')).toEqual({ ok: false, error: `EACCES: ${ROOT}/b.txt` })
    expect(answers.openRel()).toBe('b.txt')
  })
})
