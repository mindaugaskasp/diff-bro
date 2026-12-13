import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  type Launch,
  closeStartup,
  elapse,
  keepHandlersOutsideMap,
  launchStartup,
  rendererReady
} from './startupSubject'

afterEach(closeStartup)

const SETTLE_MS = 3000

async function smokeTested(launch: Launch = {}): ReturnType<typeof launchStartup> {
  const startup = await launchStartup({ smoke: '1', ...launch })
  startup.reportWhenSmokeTested()
  return startup
}

const reportOf = (written: readonly string[]): unknown => {
  expect(written).toHaveLength(1)
  expect(written[0]?.endsWith('\n')).toBe(true)
  return JSON.parse(written[0] ?? '')
}

describe('the packaged smoke report', () => {
  it.each([[undefined], ['0'], ['true'], ['']])(
    'is never armed unless DIFFBRO_SMOKE is 1: %j',
    async (smoke) => {
      const startup = await launchStartup({ smoke })
      startup.reportWhenSmokeTested()
      expect(startup.ipc.listeners.get('cli:ready') ?? []).toEqual([])
      rendererReady(startup)
      elapse(SETTLE_MS * 2)
      expect(startup.written).toEqual([])
      expect(startup.electron.app.calls).toEqual([])
    }
  )

  it('says nothing and stays up until the renderer is ready', async () => {
    const startup = await smokeTested()
    elapse(SETTLE_MS * 2)
    expect(startup.written).toEqual([])
    expect(startup.electron.app.calls).toEqual([])
  })

  it('waits for startup to settle after the renderer is ready', async () => {
    const startup = await smokeTested()
    rendererReady(startup)
    elapse(SETTLE_MS - 1)
    expect(startup.written).toEqual([])
    expect(startup.electron.app.calls).toEqual([])
  })

  it('then reports one line of what main answers and where it logs, and quits', async () => {
    const startup = await smokeTested()
    startup.ipc.handle('lan:state', () => undefined)
    startup.ipc.handle('store:load', () => undefined)
    rendererReady(startup)
    elapse(SETTLE_MS)
    expect(reportOf(startup.written)).toEqual({
      smoke: 'ready',
      handlers: ['lan:state', 'store:load'],
      logDir: join(startup.profile, 'Logs')
    })
    expect(startup.electron.app.calls).toEqual(['quit'])
  })

  it('names the folder the log was moved to', async () => {
    const startup = await smokeTested({ pointedLogFolder: '/var/diffbro-logs' })
    rendererReady(startup)
    elapse(SETTLE_MS)
    expect(reportOf(startup.written)).toMatchObject({ logDir: '/var/diffbro-logs' })
  })

  it('reports no handlers when Electron keeps them other than in a map', async () => {
    const startup = await smokeTested()
    keepHandlersOutsideMap()
    rendererReady(startup)
    elapse(SETTLE_MS)
    expect(reportOf(startup.written)).toMatchObject({ smoke: 'ready', handlers: null })
  })

  it('reports once, however often the renderer says it is ready', async () => {
    const startup = await smokeTested()
    rendererReady(startup)
    rendererReady(startup)
    elapse(SETTLE_MS * 3)
    expect(startup.written).toHaveLength(1)
    expect(startup.electron.app.calls).toEqual(['quit'])
  })
})
