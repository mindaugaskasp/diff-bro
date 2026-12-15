import { describe, expect, it } from 'vitest'
import { MergeLaunchService } from '../../../../src/Modules/Merge/Application/MergeLaunchService'
import { diskText, filesOver, newWorld } from './mergeWorld'

const MERGED = '/repo/a.txt'
const SENTINEL = '/repo/a.txt.diffbro-merge-done'

describe('MergeLaunchService', () => {
  it('writes the file the launch named, tells the launcher, and is spent', () => {
    const world = newWorld()
    const launch = new MergeLaunchService(filesOver(world))
    expect(launch.pending()).toBeNull()
    launch.begin(MERGED)
    expect(launch.pending()).toBe(MERGED)
    expect(launch.write('resolved\n')).toEqual({ ok: true, value: { path: MERGED } })
    expect(diskText(world, MERGED)).toBe('resolved\n')
    expect(world.verdicts).toEqual([[SENTINEL, 'written']])
    expect(launch.pending()).toBeNull()
    expect(launch.write('again\n')).toEqual({ ok: false, error: 'no-merge' })
  })

  it.each([[undefined], [null], [7], [['x']]])('writes nothing for %j, and stays armed', (text) => {
    const world = newWorld()
    const launch = new MergeLaunchService(filesOver(world))
    launch.begin(MERGED)
    expect(launch.write(text)).toEqual({ ok: false, error: 'not-text' })
    expect(world.disk.size).toBe(0)
    expect(world.verdicts).toEqual([])
    expect(launch.pending()).toBe(MERGED)
  })

  it('says why the file could not be written, and stays armed', () => {
    const world = newWorld()
    world.unwritable.add(MERGED)
    const launch = new MergeLaunchService(filesOver(world))
    launch.begin(MERGED)
    expect(launch.write('text\n')).toEqual({ ok: false, error: `EACCES: ${MERGED}` })
    expect(world.verdicts).toEqual([])
    expect(launch.pending()).toBe(MERGED)
  })

  it('tells the launcher the file was declined, once', () => {
    const world = newWorld()
    const launch = new MergeLaunchService(filesOver(world))
    expect(launch.cancel()).toEqual({ ok: false, error: 'no-merge' })
    launch.begin(MERGED)
    expect(launch.cancel()).toEqual({ ok: true, value: null })
    expect(world.verdicts).toEqual([[SENTINEL, 'cancelled']])
    expect(launch.cancel()).toEqual({ ok: false, error: 'no-merge' })
  })

  it('ends a launch without telling anyone, and releases any launcher by name', () => {
    const world = newWorld()
    const launch = new MergeLaunchService(filesOver(world))
    launch.begin(MERGED)
    launch.end()
    expect(launch.pending()).toBeNull()
    expect(world.verdicts).toEqual([])
    launch.release('/repo/b.txt', 'written')
    expect(world.verdicts).toEqual([['/repo/b.txt.diffbro-merge-done', 'written']])
  })
})
