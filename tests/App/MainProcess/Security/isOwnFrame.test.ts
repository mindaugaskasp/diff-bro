import { beforeEach, describe, expect, it, vi } from 'vitest'

const world: { windows: { webContents: unknown }[]; served: string } = vi.hoisted(() => ({
  windows: [],
  served: ''
}))

vi.mock('electron', () => ({
  BrowserWindow: { ['getAllWindows']: (): unknown[] => world.windows }
}))
vi.mock('../../../../src/App/MainProcess/Window/devUrl', () => ({
  devUrl: (): string | undefined => (world.served === '' ? undefined : world.served)
}))

const { isOwnFrame } = await import('../../../../src/App/MainProcess/Security/isOwnFrame')

const PAGE = { id: 1 }
const ownFrame = { parent: null, url: 'diffbro://bundle/index.html' }

beforeEach(() => {
  world.windows = [{ webContents: PAGE }]
  world.served = ''
})

describe('isOwnFrame', () => {
  it('answers the main frame of an app window showing a bundle page', () => {
    expect(isOwnFrame({ sender: PAGE, senderFrame: ownFrame })).toBe(true)
  })

  it('answers the dev server’s page while it is served', () => {
    world.served = 'http://localhost:5173'
    const senderFrame = { parent: null, url: 'http://localhost:5173/index.html' }
    expect(isOwnFrame({ sender: PAGE, senderFrame })).toBe(true)
  })

  it('refuses a frame inside the page', () => {
    const senderFrame = { ...ownFrame, parent: ownFrame }
    expect(isOwnFrame({ sender: PAGE, senderFrame })).toBe(false)
  })

  it('refuses a page of another origin', () => {
    const senderFrame = { parent: null, url: 'https://example.com/index.html' }
    expect(isOwnFrame({ sender: PAGE, senderFrame })).toBe(false)
  })

  it('refuses a frame that is gone', () => {
    expect(isOwnFrame({ sender: PAGE, senderFrame: null })).toBe(false)
    expect(isOwnFrame({ sender: PAGE })).toBe(false)
    expect(isOwnFrame(null)).toBe(false)
  })

  it('refuses a frame that cannot be read', () => {
    const event = {
      sender: PAGE,
      get senderFrame(): never {
        throw new Error('Render frame was disposed')
      }
    }
    expect(isOwnFrame(event)).toBe(false)
  })

  it('refuses a frame with no address', () => {
    expect(isOwnFrame({ sender: PAGE, senderFrame: { parent: null } })).toBe(false)
  })

  it('refuses web contents that are no window of the app', () => {
    expect(isOwnFrame({ sender: { id: 2 }, senderFrame: ownFrame })).toBe(false)
  })
})
