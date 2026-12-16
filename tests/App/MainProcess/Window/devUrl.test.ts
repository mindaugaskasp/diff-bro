import { afterEach, describe, expect, it, vi } from 'vitest'

const world = vi.hoisted(() => ({ isPackaged: false }))

vi.mock('electron', () => ({
  app: {
    get isPackaged(): boolean {
      return world.isPackaged
    }
  }
}))

async function devUrlWith(url: string, isPackaged: boolean): Promise<string | undefined> {
  vi.resetModules()
  vi.stubEnv('ELECTRON_RENDERER_URL', url)
  world.isPackaged = isPackaged
  const loaded = await import('../../../../src/App/MainProcess/Window/devUrl')
  return loaded.devUrl()
}

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('the dev server’s address', () => {
  it('is read in a dev run', async () => {
    expect(await devUrlWith('http://localhost:5173', false)).toBe('http://localhost:5173')
  })

  it('is ignored by a packaged build, whatever the environment says', async () => {
    expect(await devUrlWith('http://evil.example', true)).toBeUndefined()
  })
})
