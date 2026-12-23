import { describe, expect, it, vi } from 'vitest'
import type { composeWindowApi } from '../../../src/App/WindowApi/composeWindowApi'

type WindowApi = ReturnType<typeof composeWindowApi>
type Listener = (...given: readonly unknown[]) => void

interface ElectronWorld {
  readonly exposed: Map<string, WindowApi>
  readonly invoked: unknown[][]
  readonly sent: unknown[][]
  readonly listeners: Map<string, Listener>
}

const electron = vi.hoisted((): ElectronWorld => ({
  exposed: new Map(),
  invoked: [],
  sent: [],
  listeners: new Map()
}))

vi.mock('electron', () => ({
  contextBridge: {
    exposeInMainWorld: (key: string, api: WindowApi): void => {
      electron.exposed.set(key, api)
    }
  },
  ipcRenderer: {
    invoke: async (...given: readonly unknown[]): Promise<unknown> => {
      electron.invoked.push([...given])
      return Promise.resolve({ ok: true, value: {} })
    },
    sendSync: (): unknown => ({ ok: true, value: '1.2.3' }),
    send: (...given: readonly unknown[]): void => {
      electron.sent.push([...given])
    },
    on: (name: string, listener: Listener): void => {
      electron.listeners.set(name, listener)
    },
    removeListener: (name: string, listener: Listener): void => {
      if (electron.listeners.get(name) === listener) electron.listeners.delete(name)
    }
  },
  webUtils: { ['getPathForFile']: (): string => '/drops/a.txt' }
}))

await import('../../../src/App/WindowApi/index')

function exposedApi(): WindowApi {
  const api = electron.exposed.get('api')
  if (api === undefined) throw new Error('nothing exposed as api')
  return api
}

describe('the preload', () => {
  it('exposes window.api, and only that, to the page', () => {
    expect([...electron.exposed.keys()]).toEqual(['api'])
  })

  it("reaches main through Electron's ipcRenderer", async () => {
    const api = exposedApi()
    expect(api.appVersion).toBe('1.2.3')
    await api.hashText({ text: 'abc' })
    api.cliReady()
    expect(electron.invoked).toContainEqual(['hash:text', { text: 'abc' }])
    expect(electron.sent).toEqual([['cli:ready', undefined]])
  })

  it('hands a listener the payload and never the event', () => {
    const heard: unknown[][] = []
    exposedApi().onMenuAction((...given: unknown[]) => {
      heard.push(given)
    })
    electron.listeners.get('menu:action')?.({ sender: 'main' }, 'swap')
    expect(heard).toEqual([['swap']])
  })

  it('stops telling a listener that was taken off', () => {
    const heard: unknown[] = []
    const stop = exposedApi().onFullScreenChange((isFullScreen) => heard.push(isFullScreen))
    electron.listeners.get('window:fullscreen')?.({ sender: 'main' }, true)
    stop()
    expect([heard, electron.listeners.has('window:fullscreen')]).toEqual([[true], false])
  })

  it("reads a dropped file's path through webUtils", () => {
    expect(exposedApi().getPathForFile(new File([], 'a.txt'))).toBe('/drops/a.txt')
  })
})
