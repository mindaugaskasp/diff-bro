import { describe, expect, it } from 'vitest'
import { FileReadService } from '../../../../src/Modules/Comparison/Application/FileReadService'
import { ReadGateService } from '../../../../src/Modules/Comparison/Application/ReadGateService'
import { err } from '../../../../src/Shared/Kernel/err'
import { ok } from '../../../../src/Shared/Kernel/ok'
import { type World, deskOver, filesOver, newWorld, paths, readersOver } from './comparisonWorld'

const MEGABYTE = 1024 * 1024
const CALLER = { window: 1 }
const LOUD = { caller: CALLER, isQuiet: false }
const QUIET = { caller: CALLER, isQuiet: true }
const XLSX = Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.alloc(8)])

function serviceOver(world: World): { reads: FileReadService; gate: ReadGateService } {
  const gate = new ReadGateService(paths)
  const reads = new FileReadService({
    gate,
    paths,
    files: filesOver(world),
    desk: deskOver(world),
    readers: readersOver(world)
  })
  return { reads, gate }
}

function allowedFile(world: World, path: string, bytes: Uint8Array | string): FileReadService {
  world.disk.set(path, Buffer.from(bytes))
  const { reads, gate } = serviceOver(world)
  gate.allow(path)
  return reads
}

describe('FileReadService.pick', () => {
  it('asks over the caller for the side, reads the file picked, and makes it readable', async () => {
    const world = newWorld()
    world.disk.set('/a.txt', Buffer.from('hello'))
    world.pickedPath = '/a.txt'
    const { reads, gate } = serviceOver(world)
    expect(await reads.pick('left', CALLER)).toEqual(
      ok({ path: '/a.txt', name: 'a.txt', content: 'hello', encoding: 'TEST-8', size: 5 })
    )
    expect(world.asked).toEqual([['pick', 'left', CALLER]])
    expect(gate.mayRead('/a.txt')).toBe(true)
  })

  it('answers nothing, and allows nothing, when the dialog is closed', async () => {
    const { reads } = serviceOver(newWorld())
    expect(await reads.pick('left', CALLER)).toEqual(ok(null))
  })
})

describe('FileReadService.pickPair', () => {
  it('asks over the caller, and makes the first two files picked readable', async () => {
    const world = newWorld()
    world.pickedPaths = ['/a.txt', '/b.txt', '/c.txt']
    const { reads, gate } = serviceOver(world)
    expect(await reads.pickPair(CALLER)).toEqual(['/a.txt', '/b.txt'])
    expect(world.asked).toEqual([['pick-files', CALLER]])
    expect(['/a.txt', '/b.txt', '/c.txt'].map((path) => gate.mayRead(path))).toEqual([
      true,
      true,
      false
    ])
  })

  it('answers none when the dialog is closed', async () => {
    const { reads } = serviceOver(newWorld())
    expect(await reads.pickPair(CALLER)).toEqual([])
  })
})

describe('FileReadService.read', () => {
  it('refuses a path the gate was not told of, without touching the disk', async () => {
    const world = newWorld()
    world.disk.set('/a.txt', Buffer.from('hello'))
    expect(await serviceOver(world).reads.read('/a.txt', LOUD)).toEqual(
      err({ code: 'not-permitted' })
    )
  })

  it('answers a path that is gone as unreadable, with its name and why', async () => {
    const world = newWorld()
    const { reads, gate } = serviceOver(world)
    gate.allow('/gone.txt')
    expect(await reads.read('/gone.txt', LOUD)).toEqual(
      err({ code: 'unreadable', name: 'gone.txt', path: '/gone.txt', message: 'ENOENT: /gone.txt' })
    )
  })

  it('refuses bytes with a NUL in their head as binary', async () => {
    const reads = allowedFile(newWorld(), '/a.bin', Buffer.from([0x61, 0x00]))
    expect(await reads.read('/a.bin', LOUD)).toEqual(
      err({ code: 'binary', name: 'a.bin', path: '/a.bin' })
    )
  })

  it('hands a workbook to its reader with the cap, and answers its sheets', async () => {
    const reads = allowedFile(newWorld(), '/b.xlsx', XLSX)
    expect(await reads.read('/b.xlsx', LOUD)).toEqual(
      ok({
        path: '/b.xlsx',
        name: 'b.xlsx',
        size: 12,
        kind: 'spreadsheet',
        sheets: [{ name: 'Sheet', maxInputBytes: 100 * MEGABYTE }]
      })
    )
  })

  it('says why a workbook its reader threw on was refused', async () => {
    const reads = allowedFile(newWorld(), '/b.xlsx', XLSX.subarray(0, 4))
    expect(await reads.read('/b.xlsx', LOUD)).toEqual(
      err({ code: 'xlsx', name: 'b.xlsx', path: '/b.xlsx', message: 'not a workbook' })
    )
  })

  it('answers a descriptor for text past the stream threshold, unread and unasked', async () => {
    const world = newWorld()
    const reads = allowedFile(world, '/huge.log', Buffer.alloc(32 * MEGABYTE + 1, 'a'))
    world.isLargeLoadConfirmed = false
    expect(await reads.read('/huge.log', LOUD)).toEqual(
      ok({ path: '/huge.log', name: 'huge.log', size: 32 * MEGABYTE + 1, kind: 'streamed' })
    )
    expect(world.asked).toEqual([])
  })

  it('asks about a file past the limit set, with its size to one decimal', async () => {
    const world = newWorld()
    world.sizeLimitsMb = { text: 1 }
    const reads = allowedFile(world, '/big.txt', Buffer.alloc(MEGABYTE + MEGABYTE / 2, 'a'))
    expect(await reads.read('/big.txt', LOUD)).toMatchObject({
      ok: true,
      value: { size: 1.5 * MEGABYTE }
    })
    expect(world.asked).toEqual([['large', { name: 'big.txt', megabytes: '1.5' }, CALLER]])
  })

  it('answers nothing when the person declines, and never asks on a quiet read', async () => {
    const world = newWorld()
    world.sizeLimitsMb = { text: 1 }
    world.isLargeLoadConfirmed = false
    const reads = allowedFile(world, '/big.txt', Buffer.alloc(MEGABYTE + 1, 'a'))
    expect(await reads.read('/big.txt', LOUD)).toEqual(ok(null))
    expect(await reads.read('/big.txt', QUIET)).toEqual(ok(null))
    expect(world.asked).toHaveLength(1)
  })

  it('tells the caller once its file is to be read, never on a quiet read or a declined one', async () => {
    const world = newWorld()
    world.sizeLimitsMb = { text: 1 }
    world.disk.set('/big.txt', Buffer.alloc(MEGABYTE + 1, 'a'))
    const reads = allowedFile(world, '/a.txt', 'hello')
    await reads.read('/a.txt', QUIET)
    expect(world.announced).toEqual([])
    await reads.read('/a.txt', LOUD)
    expect(world.announced).toEqual([CALLER])
    world.isLargeLoadConfirmed = false
    const { reads: declining, gate } = serviceOver(world)
    gate.allow('/big.txt')
    await declining.read('/big.txt', LOUD)
    expect(world.announced).toEqual([CALLER])
  })

  it('does not ask about a file exactly at the limit', async () => {
    const world = newWorld()
    world.sizeLimitsMb = { text: 1 }
    const reads = allowedFile(world, '/edge.txt', Buffer.alloc(MEGABYTE, 'a'))
    expect(await reads.read('/edge.txt', QUIET)).toMatchObject({
      ok: true,
      value: { size: MEGABYTE }
    })
  })
})

describe('FileReadService.clipboardFiles', () => {
  it('reads nothing, and leaves the gate shut, unless the person just pressed paste', async () => {
    const world = newWorld()
    world.disk.set('/a.txt', Buffer.from('a'))
    world.clipboardPaths = ['/a.txt']
    world.isPasteGesture = false
    const { reads, gate } = serviceOver(world)
    expect(await reads.clipboardFiles(CALLER)).toEqual([])
    expect(gate.mayRead('/a.txt')).toBe(false)
    expect(world.asked).toEqual([['paste gesture', CALLER]])
  })

  it('reads two at most, skipping what is no file or lies in the profile, and allows what it read', async () => {
    const world = newWorld()
    for (const path of ['/a.txt', '/b.txt', '/c.txt', '/profile/key'])
      world.disk.set(path, Buffer.from(path))
    world.clipboardPaths = ['/gone.txt', '/A.txt']
    const { reads, gate } = serviceOver(world)
    expect(await reads.clipboardFiles(CALLER)).toMatchObject([
      { ok: true, value: { path: '/a.txt' } }
    ])
    world.clipboardPaths = ['/profile/key', '/b.txt', '/c.txt']
    expect(await reads.clipboardFiles(CALLER)).toMatchObject([
      { ok: true, value: { name: 'b.txt' } }
    ])
    expect([gate.mayRead('/a.txt'), gate.mayRead('/b.txt'), gate.mayRead('/c.txt')]).toEqual([
      true,
      true,
      false
    ])
  })
})

const failRead = async (): Promise<never> =>
  // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors -- a port may reject with anything
  Promise.reject('gone as text')

const workbookSheets = (): never => {
  // eslint-disable-next-line @typescript-eslint/only-throw-error -- a parser may throw anything
  throw 'a bomb'
}

describe('a read that fails with something that is no error', () => {
  it('is answered in the words of what was thrown', async () => {
    const world = newWorld()
    const gate = new ReadGateService(paths)
    const files = { ...filesOver(world), sizeOf: failRead }
    const reads = new FileReadService({
      gate,
      paths,
      files,
      desk: deskOver(world),
      readers: readersOver(world)
    })
    gate.allow('/a.txt')
    expect(await reads.read('/a.txt', LOUD)).toEqual(
      err({ code: 'unreadable', name: 'a.txt', path: '/a.txt', message: 'gone as text' })
    )
  })

  it('refuses a workbook whose reader, on another thread, rejects', async () => {
    const world = newWorld()
    world.disk.set('/book.xlsx', XLSX)
    const gate = new ReadGateService(paths)
    const reads = new FileReadService({
      gate,
      paths,
      files: filesOver(world),
      desk: deskOver(world),
      readers: {
        ...readersOver(world),
        workbookSheets: async (): Promise<never> => Promise.reject(new Error('took too long'))
      }
    })
    gate.allow('/book.xlsx')
    expect(await reads.read('/book.xlsx', LOUD)).toEqual(
      err({ code: 'xlsx', name: 'book.xlsx', path: '/book.xlsx', message: 'took too long' })
    )
  })

  it('calls a workbook unreadable where its reader says nothing of why', async () => {
    const world = newWorld()
    world.disk.set('/book.xlsx', XLSX)
    const gate = new ReadGateService(paths)
    const reads = new FileReadService({
      gate,
      paths,
      files: filesOver(world),
      desk: deskOver(world),
      readers: { ...readersOver(world), workbookSheets }
    })
    gate.allow('/book.xlsx')
    expect(await reads.read('/book.xlsx', LOUD)).toEqual(
      err({
        code: 'xlsx',
        name: 'book.xlsx',
        path: '/book.xlsx',
        message: 'unreadable spreadsheet'
      })
    )
  })
})
