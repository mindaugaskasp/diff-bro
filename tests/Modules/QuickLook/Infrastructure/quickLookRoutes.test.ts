import { describe, expect, it } from 'vitest'
import type { QuickLookWindowPorts } from '../../../../src/Modules/QuickLook/Application/QuickLookWindowPorts'
import { quickLookRoutes } from '../../../../src/Modules/QuickLook/Infrastructure/quickLookRoutes'
import type { Result } from '../../../../src/Shared/Kernel/Result'
import { ok } from '../../../../src/Shared/Kernel/ok'

interface Desk {
  readonly asked: unknown[][]
  readonly ask: (name: string, request?: unknown) => Promise<unknown>
}

function recordingPorts(asked: unknown[][]): QuickLookWindowPorts {
  return {
    toggle: () => asked.push(['toggle']),
    hide: () => asked.push(['hide']),
    bindShortcut: (accelerator): Result<null, never> => {
      asked.push(['bindShortcut', accelerator])
      return ok(null)
    },
    openInMain: (chosen) => asked.push(['openInMain', chosen]),
    fit: (size) => asked.push(['fit', size]),
    letPointerThrough: (isLetThrough) => asked.push(['letPointerThrough', isLetThrough])
  }
}

function deskOf(): Desk {
  const asked: unknown[][] = []
  const routes = quickLookRoutes(recordingPorts(asked))
  return {
    asked,
    ask: async (name, request): Promise<unknown> => {
      const served = routes.find((candidate) => candidate.channel.name === name)
      if (!served) throw new Error(`no route for ${name}`)
      return served.answer(request)
    }
  }
}

const DONE = { ok: true, value: null }

describe('the quick look routes', () => {
  it('are served under the names the preload invokes', () => {
    expect(quickLookRoutes(recordingPorts([])).map((served) => served.channel.name)).toEqual([
      'quicklook:toggle',
      'quicklook:setShortcut',
      'quicklook:hide',
      'quicklook:open',
      'quicklook:fit',
      'quicklook:pointer'
    ])
  })

  it('hand each request to the window as it came', async () => {
    const desk = deskOf()
    expect(await desk.ask('quicklook:toggle')).toEqual(DONE)
    expect(await desk.ask('quicklook:setShortcut', 'Alt+K')).toEqual(DONE)
    expect(await desk.ask('quicklook:hide')).toEqual(DONE)
    expect(await desk.ask('quicklook:open', { kind: 'snippet', id: 's1' })).toEqual(DONE)
    expect(desk.asked).toEqual([
      ['toggle'],
      ['bindShortcut', 'Alt+K'],
      ['hide'],
      ['openInMain', { kind: 'snippet', id: 's1' }]
    ])
  })

  it('fit the window to the card’s size', async () => {
    const desk = deskOf()
    expect(await desk.ask('quicklook:fit', { width: 600, height: 300 })).toEqual(DONE)
    expect(desk.asked).toEqual([['fit', { width: 600, height: 300 }]])
  })

  it('refuse a card size that is no whole pixel count or past any display', async () => {
    const desk = deskOf()
    for (const size of [
      { width: 0, height: 300 },
      { width: 600, height: 8193 },
      { width: 600.5, height: 300 },
      { width: 600 }
    ]) {
      await expect(desk.ask('quicklook:fit', size)).rejects.toThrow()
    }
    expect(desk.asked).toEqual([])
  })

  it('let the pointer through only while it is off the card', async () => {
    const desk = deskOf()
    expect(await desk.ask('quicklook:pointer', { isOverCard: false })).toEqual(DONE)
    expect(await desk.ask('quicklook:pointer', { isOverCard: true })).toEqual(DONE)
    expect(desk.asked).toEqual([
      ['letPointerThrough', true],
      ['letPointerThrough', false]
    ])
    await expect(desk.ask('quicklook:pointer', { isOverCard: 'yes' })).rejects.toThrow()
  })
})
