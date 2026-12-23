import { describe, expect, it, vi } from 'vitest'

const world = vi.hoisted((): { port: object | null; posted: unknown[]; listened: string[] } => ({
  port: null,
  posted: [],
  listened: []
}))

vi.mock('node:worker_threads', () => {
  const threads = {
    get parentPort(): object | null {
      return world.port
    }
  }
  return {
    default: threads,
    get parentPort(): object | null {
      return world.port
    }
  }
})

async function runEntry(): Promise<void> {
  vi.resetModules()
  await import('../../../../src/App/MainProcess/Spreadsheet/xlsxWorker')
}

describe('the workbook thread’s entry', () => {
  it('does nothing when it is not run as a thread', async () => {
    await runEntry()
    expect(world.posted).toEqual([])
  })

  it('listens for workbooks and says it is ready', async () => {
    world.port = {
      on: (event: string): void => void world.listened.push(event),
      postMessage: (told: unknown): void => void world.posted.push(told)
    }
    await runEntry()
    expect([world.listened, world.posted]).toEqual([['message'], ['workbook-thread-ready']])
  })
})
