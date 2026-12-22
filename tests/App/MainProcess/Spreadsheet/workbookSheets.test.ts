import { beforeEach, describe, expect, it, vi } from 'vitest'

type Hear = (told: unknown) => void

interface ThreadWorld {
  readonly started: string[]
  readonly heard: Map<string, Hear>
  readonly logged: { message?: string }[]
  startFault: Error | null
}

const { world, threads } = vi.hoisted(() => {
  const held: ThreadWorld = { started: [], heard: new Map(), logged: [], startFault: null }
  // Stands in for Node's Worker: a constructor that hands back the fake thread.
  function fakeWorker(file: string): object {
    if (held.startFault) throw held.startFault
    held.started.push(file)
    return {
      on: (event: string, hear: Hear): void => void held.heard.set(event, hear),
      postMessage: (): void => {
        held.heard.get('message')?.({ ok: true, sheets: [{ name: 'Off thread' }] })
      },
      terminate: (): void => undefined
    }
  }
  return { world: held, threads: { Worker: fakeWorker, default: { Worker: fakeWorker } } }
})

vi.mock('node:worker_threads', () => threads)

vi.mock('../../../../src/App/MainProcess/ErrorLog/appendLog', () => ({
  appendLog: (record: { message?: string }): void => void world.logged.push(record)
}))

const { workbookSheets } =
  await import('../../../../src/App/MainProcess/Spreadsheet/workbookSheets')

beforeEach(() => {
  world.started.length = 0
  world.logged.length = 0
})

describe('a workbook read in main', () => {
  it('runs on a thread started from the entry built beside main’s', async () => {
    const reading = workbookSheets(new Uint8Array([1]), 64)
    world.heard.get('message')?.('workbook-thread-ready')
    await expect(reading).resolves.toEqual([{ name: 'Off thread' }])
    expect(world.started.map((file) => file.replace(/^.*[/\\]/u, ''))).toEqual(['xlsxWorker.js'])
  })

  it('says so in the log, once, when no thread can be had, and reads on main', async () => {
    world.startFault = new Error('no workers here')
    await expect(workbookSheets(new Uint8Array([1]), 64)).rejects.toHaveProperty('code', 'unzip')
    expect(world.logged.map((record) => record.message)).toEqual([
      'Workbook thread unavailable, reading on main: Error: no workers here'
    ])
  })
})
