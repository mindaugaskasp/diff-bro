import { beforeEach, describe, expect, it } from 'vitest'
import { listenToMain } from '../../../../src/App/RendererProcess/WindowApi/listenToMain'

type Heard = (told: never) => void

interface MainSide {
  readonly heard: Map<string, Heard>
  readonly opened: unknown[]
  readonly menu: string[]
  readonly launches: unknown[]
  reads: number
}

function wiredMain(): MainSide {
  const side: MainSide = { heard: new Map(), opened: [], menu: [], launches: [], reads: 0 }
  const listen =
    (channel: string) =>
    (listener: Heard): void => {
      side.heard.set(channel, listener)
    }
  Reflect.set(window, 'api', {
    onMenuAction: listen('menu'),
    onQuickLookOpen: listen('quicklook'),
    onCliCommand: listen('cli'),
    onFileReading: listen('reading')
  })
  listenToMain({
    comparison: {
      openFromQuickLook: async (payload: unknown): Promise<void> => {
        side.opened.push(payload)
        await Promise.resolve()
      },
      markReading: (): void => {
        side.reads += 1
      }
    },
    runFromMenu: (action) => {
      side.menu.push(action)
    },
    runCli: (launch) => side.launches.push(launch)
  })
  return side
}

function tell(side: MainSide, channel: string, told: unknown): void {
  const listener = side.heard.get(channel)
  if (!listener) throw new Error(`nothing listens on ${channel}`)
  Reflect.apply(listener, undefined, [told])
}

describe('what main pushes to the window', () => {
  let side: MainSide
  beforeEach(() => {
    side = wiredMain()
  })

  it('listens on all four channels', () => {
    expect([...side.heard.keys()]).toEqual(['menu', 'quicklook', 'cli', 'reading'])
  })

  it('marks the side asked for as being read', () => {
    tell(side, 'reading', undefined)
    expect(side.reads).toBe(1)
  })

  it('runs a menu action by its name', () => {
    tell(side, 'menu', 'openSettings')
    expect(side.menu).toEqual(['openSettings'])
  })

  it('opens a launcher result in the comparison', () => {
    tell(side, 'quicklook', { kind: 'snippet', id: 's1' })
    expect(side.opened).toEqual([{ kind: 'snippet', id: 's1' }])
  })

  it('hands a terminal command to the command line', () => {
    tell(side, 'cli', { command: 'compare' })
    expect(side.launches).toEqual([{ command: 'compare' }])
  })

  it('runs nothing until main says something', () => {
    expect([side.menu, side.opened, side.launches, side.reads]).toEqual([[], [], [], 0])
  })
})
