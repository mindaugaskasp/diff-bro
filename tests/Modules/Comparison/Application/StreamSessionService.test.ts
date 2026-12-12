import { describe, expect, it } from 'vitest'
import { ReadGateService } from '../../../../src/Modules/Comparison/Application/ReadGateService'
import { StreamSessionService } from '../../../../src/Modules/Comparison/Application/StreamSessionService'
import { err } from '../../../../src/Shared/Kernel/err'
import { ok } from '../../../../src/Shared/Kernel/ok'
import { type World, newWorld, paths, readersOver } from './comparisonWorld'

function serviceOver(world: World, allowed: readonly string[]): StreamSessionService {
  const gate = new ReadGateService(paths)
  for (const path of allowed) gate.allow(path)
  let issued = 0
  const newToken = (): string => {
    issued += 1
    return `token-${issued.toString()}`
  }
  return new StreamSessionService({ gate, readers: readersOver(world), newToken })
}

function pairWorld(): World {
  const world = newWorld()
  world.disk.set('/left', Buffer.from('one\ntwo\nthree'))
  world.disk.set('/right', Buffer.from('uno\ndos'))
  return world
}

describe('StreamSessionService.open', () => {
  it('indexes both sides, aligns them, and answers a token with the counts', async () => {
    const streams = serviceOver(pairWorld(), ['/left', '/right'])
    expect(await streams.open('/left', '/right')).toEqual(
      ok({
        token: 'token-1',
        runs: Int32Array.from([0, 0, 3, 0, 2]),
        additions: 2,
        deletions: 3,
        isApproximate: false,
        leftLines: 3,
        rightLines: 2,
        isTruncated: false,
        maxLines: 4_000_000
      })
    )
  })

  it('refuses when either side is not readable, before indexing anything', async () => {
    const world = pairWorld()
    const streams = serviceOver(world, ['/left'])
    expect(await streams.open('/left', '/right')).toEqual(err('not-permitted'))
    expect(await streams.open('/right', '/left')).toEqual(err('not-permitted'))
    expect(world.indexed).toEqual([])
  })

  it('says a side that cannot be indexed is unreadable', async () => {
    const streams = serviceOver(pairWorld(), ['/left', '/gone'])
    expect(await streams.open('/left', '/gone')).toEqual(err('unreadable'))
  })

  it('says the comparison was cut short when either index was', async () => {
    const world = pairWorld()
    world.disk.set('/right', Buffer.from('uno\n…'))
    const opened = await serviceOver(world, ['/left', '/right']).open('/left', '/right')
    expect(opened).toMatchObject({ ok: true, value: { isTruncated: true } })
  })

  it('uses an index again while the file is as it was, and indexes again once it changed', async () => {
    const world = pairWorld()
    const streams = serviceOver(world, ['/left', '/right'])
    await streams.open('/left', '/right')
    await streams.open('/left', '/right')
    expect(world.indexed).toEqual(['/left', '/right'])
    world.stamps.set('/right', 'changed')
    await streams.open('/left', '/right')
    expect(world.indexed).toEqual(['/left', '/right', '/right'])
  })
})

describe('StreamSessionService.lines', () => {
  it('reads the window asked of the side named, through that side’s index', async () => {
    const world = pairWorld()
    const streams = serviceOver(world, ['/left', '/right'])
    await streams.open('/left', '/right')
    const asked = { token: 'token-1', side: 'right', from: 0, to: 2 }
    expect(await streams.lines(asked)).toEqual(ok(['uno', 'dos']))
    expect(world.lineReads).toEqual([['/right', 0, 2]])
  })

  it('refuses an unknown token, then a malformed window, then one past the side', async () => {
    const streams = serviceOver(pairWorld(), ['/left', '/right'])
    await streams.open('/left', '/right')
    expect(await streams.lines({ token: 'made-up', side: 'left', from: 0, to: 1 })).toEqual(
      err('no-session')
    )
    expect(await streams.lines(null)).toEqual(err('no-session'))
    expect(await streams.lines({ token: 'token-1', side: 'up', from: 0, to: 1 })).toEqual(
      err('bad-args')
    )
    expect(await streams.lines({ token: 'token-1', side: 'right', from: 0, to: 3 })).toEqual(
      err('bad-range')
    )
  })

  it('says the side is unreadable when the read fails', async () => {
    const world = pairWorld()
    const streams = serviceOver(world, ['/left', '/right'])
    await streams.open('/left', '/right')
    world.isLineReadBroken = true
    expect(await streams.lines({ token: 'token-1', side: 'left', from: 0, to: 1 })).toEqual(
      err('unreadable')
    )
  })

  it('serves nothing after a close, and keeps four sessions, the oldest closed first', async () => {
    const streams = serviceOver(pairWorld(), ['/left', '/right'])
    for (let opened = 0; opened < 5; opened += 1) await streams.open('/left', '/right')
    const window = { side: 'left', from: 0, to: 1 }
    expect(await streams.lines({ token: 'token-1', ...window })).toEqual(err('no-session'))
    expect(await streams.lines({ token: 'token-2', ...window })).toEqual(ok(['one']))
    streams.close('token-2')
    streams.close(7)
    expect(await streams.lines({ token: 'token-2', ...window })).toEqual(err('no-session'))
  })
})
