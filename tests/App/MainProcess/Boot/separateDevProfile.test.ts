import { join } from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const world = vi.hoisted(() => ({
  switches: new Set<string>(),
  paths: new Map<string, string>([['appData', '/home/me/.config']])
}))

vi.mock('electron', () => ({
  app: {
    commandLine: { hasSwitch: (name: string): boolean => world.switches.has(name) },
    ['getPath']: (name: string): string => world.paths.get(name) ?? '',
    setPath: (name: string, path: string): void => {
      world.paths.set(name, path)
    }
  }
}))

async function runWith(devUrl: string | undefined): Promise<void> {
  vi.resetModules()
  vi.doMock('../../../../src/App/MainProcess/Window/devUrl', () => ({
    devUrl: (): string | undefined => devUrl
  }))
  const { separateDevProfile } =
    await import('../../../../src/App/MainProcess/Boot/separateDevProfile')
  separateDevProfile()
}

beforeEach(() => {
  world.switches.clear()
  world.paths.delete('userData')
})

describe('a dev run’s profile', () => {
  it('is its own folder beside the installed app’s', async () => {
    await runWith('http://localhost:5173')
    expect(world.paths.get('userData')).toBe(join('/home/me/.config', 'diffbro-dev'))
  })

  it('is left alone for a build, and for a run that names its own folder', async () => {
    await runWith(undefined)
    expect(world.paths.has('userData')).toBe(false)
    world.switches.add('user-data-dir')
    await runWith('http://localhost:5173')
    expect(world.paths.has('userData')).toBe(false)
  })
})
