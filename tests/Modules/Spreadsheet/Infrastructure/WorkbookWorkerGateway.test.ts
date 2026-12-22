import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { WorkbookThread } from '../../../../src/Modules/Spreadsheet/Application/Ports/WorkbookThread'
import { XlsxError } from '../../../../src/Modules/Spreadsheet/Domain/Xlsx/XlsxError'
import { WorkbookWorkerGateway } from '../../../../src/Modules/Spreadsheet/Infrastructure/WorkbookWorkerGateway'
import { WORKBOOK_READY } from '../../../../src/Modules/Spreadsheet/Infrastructure/workbookReady'

type Hear = (told: unknown) => void

interface FakeThread extends WorkbookThread {
  readonly posted: { message: unknown; transfer: readonly unknown[] }[]
  readonly tell: (event: string, told?: unknown) => void
  isStopped: boolean
}

function fakeThread(): FakeThread {
  const heard = new Map<string, Hear[]>()
  const thread: FakeThread = {
    posted: [],
    isStopped: false,
    on: (event, hear) => heard.set(event, [...(heard.get(event) ?? []), hear]),
    postMessage: (message, transfer) => thread.posted.push({ message, transfer }),
    terminate: () => {
      thread.isStopped = true
    },
    tell: (event, told) => {
      for (const hear of heard.get(event) ?? []) hear(told)
    }
  }
  return thread
}

interface World {
  readonly threads: FakeThread[]
  readonly parsedHere: Uint8Array[]
  readonly unavailable: unknown[]
  readonly gateway: WorkbookWorkerGateway
}

function newWorld(spawn?: () => WorkbookThread): World {
  const threads: FakeThread[] = []
  const parsedHere: Uint8Array[] = []
  const unavailable: unknown[] = []
  const gateway = new WorkbookWorkerGateway({
    spawn:
      spawn ??
      ((): WorkbookThread => {
        const thread = fakeThread()
        threads.push(thread)
        return thread
      }),
    timeoutMs: 1000,
    parseHere: (bytes): unknown[] => {
      parsedHere.push(bytes)
      return [{ name: 'Here' }]
    },
    noteUnavailable: (fault): void => void unavailable.push(fault)
  })
  return { threads, parsedHere, unavailable, gateway }
}

const threadOf = (world: World): FakeThread => {
  const [thread] = world.threads
  if (!thread) throw new Error('no thread was started')
  return thread
}

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

describe('WorkbookWorkerGateway', () => {
  it('hands a ready thread the bytes themselves, not a copy, and answers with its sheets', async () => {
    const world = newWorld()
    const bytes = new Uint8Array([1, 2, 3])
    const { buffer } = bytes
    const reading = world.gateway.sheets(bytes, 64)
    const thread = threadOf(world)
    thread.tell('message', 'not the ready word')
    expect(thread.posted).toEqual([])
    thread.tell('message', WORKBOOK_READY)
    expect(thread.posted).toEqual([{ message: { bytes, maxInputBytes: 64 }, transfer: [buffer] }])
    thread.tell('message', { ok: true, sheets: [{ name: 'Sheet1' }] })
    await expect(reading).resolves.toEqual([{ name: 'Sheet1' }])
    expect([thread.isStopped, world.parsedHere]).toEqual([true, []])
  })

  it('copies bytes that are a window onto a larger buffer, and gives up only the copy', async () => {
    const world = newWorld()
    const pool = new Uint8Array([9, 1, 2, 9])
    const reading = world.gateway.sheets(pool.subarray(1, 3), 64)
    const thread = threadOf(world)
    thread.tell('message', WORKBOOK_READY)
    const [{ transfer } = { transfer: [] }] = thread.posted
    expect(transfer).not.toContain(pool.buffer)
    expect(thread.posted[0]?.message).toEqual({ bytes: new Uint8Array([1, 2]), maxInputBytes: 64 })
    thread.tell('message', { ok: true, sheets: [] })
    await expect(reading).resolves.toEqual([])
  })

  it('refuses in the words and under the code the thread gave', async () => {
    const world = newWorld()
    const reading = world.gateway.sheets(new Uint8Array([1]), 64)
    threadOf(world).tell('message', WORKBOOK_READY)
    threadOf(world).tell('message', { ok: false, code: 'bomb', message: 'too large inflated' })
    await expect(reading).rejects.toEqual(new XlsxError('bomb', 'too large inflated'))
    await expect(reading).rejects.toHaveProperty('code', 'bomb')
  })

  it('refuses a reply that is none it knows', async () => {
    const world = newWorld()
    const reading = world.gateway.sheets(new Uint8Array([1]), 64)
    threadOf(world).tell('message', WORKBOOK_READY)
    threadOf(world).tell('message', { ok: true, sheets: 'none' })
    await expect(reading).rejects.toBeInstanceOf(XlsxError)
  })

  it('stops a thread that takes too long, and refuses', async () => {
    const world = newWorld()
    const reading = world.gateway.sheets(new Uint8Array([1]), 64)
    threadOf(world).tell('message', WORKBOOK_READY)
    vi.advanceTimersByTime(1000)
    await expect(reading).rejects.toBeInstanceOf(XlsxError)
    expect(threadOf(world).isStopped).toBe(true)
  })

  it('refuses when the thread dies at work: a crash or an exit with no answer', async () => {
    const world = newWorld()
    const crashed = world.gateway.sheets(new Uint8Array([1]), 64)
    threadOf(world).tell('message', WORKBOOK_READY)
    threadOf(world).tell('error', new Error('out of memory'))
    await expect(crashed).rejects.toBeInstanceOf(XlsxError)
    const gone = world.gateway.sheets(new Uint8Array([1]), 64)
    world.threads[1]?.tell('exit', 1)
    await expect(gone).rejects.toBeInstanceOf(XlsxError)
    expect([world.parsedHere, world.unavailable]).toEqual([[], []])
  })

  it('reads here, once and for good, when a thread never comes up', async () => {
    const world = newWorld()
    const bytes = new Uint8Array([1, 2])
    const reading = world.gateway.sheets(bytes, 64)
    const fault = new Error('Cannot find module xlsxWorker.js')
    threadOf(world).tell('error', fault)
    await expect(reading).resolves.toEqual([{ name: 'Here' }])
    await expect(world.gateway.sheets(bytes, 64)).resolves.toEqual([{ name: 'Here' }])
    expect([world.threads.length, world.parsedHere, world.unavailable]).toEqual([
      1,
      [bytes, bytes],
      [fault]
    ])
  })

  it('reads here when no thread can be started at all', async () => {
    const fault = new Error('workers are off')
    const world = newWorld(() => {
      throw fault
    })
    await expect(world.gateway.sheets(new Uint8Array([1]), 64)).resolves.toEqual([{ name: 'Here' }])
    expect(world.unavailable).toEqual([fault])
  })
})
