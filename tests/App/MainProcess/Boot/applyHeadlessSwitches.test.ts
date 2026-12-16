import { afterEach, describe, expect, it, vi } from 'vitest'

const world: { isPackaged: boolean; switches: string[] } = vi.hoisted(() => ({
  isPackaged: false,
  switches: []
}))

vi.mock('electron', () => ({
  app: {
    get isPackaged(): boolean {
      return world.isPackaged
    },
    commandLine: {
      appendSwitch: (name: string): void => {
        world.switches.push(name)
      }
    },
    disableHardwareAcceleration: (): void => {
      world.switches.push('hardware acceleration off')
    }
  }
}))

const { applyHeadlessSwitches } =
  await import('../../../../src/App/MainProcess/Boot/applyHeadlessSwitches')

function switchesWith(docker: string, isPackaged: boolean): string[] {
  world.switches = []
  world.isPackaged = isPackaged
  vi.stubEnv('DIFFBRO_DOCKER', docker)
  applyHeadlessSwitches()
  return world.switches
}

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('the headless switches', () => {
  it('turn the sandbox off for an unpackaged run in a container', () => {
    expect(switchesWith('1', false)).toContain('no-sandbox')
  })

  it('are never applied to a packaged build', () => {
    expect(switchesWith('1', true)).toEqual([])
  })
})
