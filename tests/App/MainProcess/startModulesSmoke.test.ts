import { describe, expect, it, vi } from 'vitest'
import { idleLegacyMain } from './Legacy/idleLegacyMain'

type Ready = (listener: () => void) => void

const armed: { onceReady: Ready | null; handlerNames: (() => unknown) | null } = {
  onceReady: null,
  handlerNames: null
}

vi.mock('../../../src/App/MainProcess/Boot/reportWhenSmokeTested', () => ({
  reportWhenSmokeTested: (onceReady: Ready, handlerNames: () => unknown): void => {
    Object.assign(armed, { onceReady, handlerNames })
  }
}))

const { startModules } = await import('../../../src/App/MainProcess/startModules')

const listener = (): void => undefined

describe('startModules and the packaged smoke report', () => {
  it('lends it the renderer’s first word and the channels main answers', () => {
    const waiting: [string, () => void][] = []
    const ipcMain = {
      handle: (): void => undefined,
      once: (name: string, heard: () => void): void => {
        waiting.push([name, heard])
      },
      ['_invokeHandlers']: new Map([['lan:state', listener]])
    }
    startModules({ ...idleLegacyMain(), ipcMain })
    armed.onceReady?.(listener)
    expect(waiting).toEqual([['cli:ready', listener]])
    expect(armed.handlerNames?.()).toEqual(['lan:state'])
  })

  it('waits on nothing where the host listens to nothing once', () => {
    startModules(idleLegacyMain())
    expect(() => armed.onceReady?.(() => undefined)).not.toThrow()
  })
})

describe('startModules and the renderer’s first word', () => {
  it('hands the page that says it is listening to the terminal command', () => {
    type Heard = (event: object, request: unknown) => void
    const listeners = new Map<string, Heard>()
    const ipcMain = {
      handle: (): void => undefined,
      on: (name: string, heard: Heard): void => void listeners.set(name, heard)
    }
    const pages: unknown[] = []
    startModules({ ...idleLegacyMain(), ipcMain, cliReady: (page) => void pages.push(page) })
    listeners.get('cli:ready')?.({ sender: 'page' }, undefined)
    expect(pages).toEqual(['page'])
    startModules({ ...idleLegacyMain(), ipcMain })
    expect(() => listeners.get('cli:ready')?.({ sender: 'page' }, undefined)).not.toThrow()
  })
})
