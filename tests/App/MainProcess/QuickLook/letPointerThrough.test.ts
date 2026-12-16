import { describe, expect, it, vi } from 'vitest'

interface FakeLauncher {
  readonly steps: string[]
  isDestroyed: () => boolean
  setIgnoreMouseEvents: (isIgnoring: boolean, options: object) => void
}

const world = vi.hoisted((): { made: FakeLauncher[] } => ({ made: [] }))

vi.mock('electron', () => ({ BrowserWindow: {} }))
vi.mock('../../../../src/App/MainProcess/QuickLook/buildLauncher', () => ({
  buildLauncher: (): FakeLauncher => {
    const launcher: FakeLauncher = {
      steps: [],
      isDestroyed: () => false,
      setIgnoreMouseEvents: (isIgnoring, options): void => {
        launcher.steps.push(`setIgnoreMouseEvents ${String(isIgnoring)} ${JSON.stringify(options)}`)
      }
    }
    world.made.push(launcher)
    return launcher
  }
}))

interface Pointing {
  readonly letThrough: (isLetThrough: boolean) => void
  readonly summon: () => FakeLauncher
}

// The route is read once, as the module loads, so each case loads it afresh.
async function pointingOn(platform: string): Promise<Pointing> {
  vi.resetModules()
  world.made.length = 0
  const original = Object.getOwnPropertyDescriptor(process, 'platform')
  Object.defineProperty(process, 'platform', { ['value']: platform, configurable: true })
  try {
    const { letPointerThrough } =
      await import('../../../../src/App/MainProcess/QuickLook/letPointerThrough')
    const held = (await import('../../../../src/App/MainProcess/QuickLook/launcher')).LAUNCHER
    return {
      letThrough: letPointerThrough,
      summon: (): FakeLauncher => {
        held.ensure(() => undefined)
        const [made] = world.made
        if (made === undefined) throw new Error('no launcher was made')
        return made
      }
    }
  } finally {
    if (original) Object.defineProperty(process, 'platform', original)
  }
}

describe('the pointer round the card', () => {
  it('passes through the overlay window, its moves still forwarded', async () => {
    for (const platform of ['darwin', 'win32']) {
      const pointing = await pointingOn(platform)
      const launcher = pointing.summon()
      pointing.letThrough(true)
      pointing.letThrough(false)
      expect(launcher.steps).toEqual([
        'setIgnoreMouseEvents true {"forward":true}',
        'setIgnoreMouseEvents false {"forward":true}'
      ])
    }
  })

  it('is left to a window resized to its card', async () => {
    const pointing = await pointingOn('linux')
    const launcher = pointing.summon()
    pointing.letThrough(true)
    expect(launcher.steps).toEqual([])
  })

  it('makes no window when none was summoned', async () => {
    const pointing = await pointingOn('darwin')
    pointing.letThrough(true)
    expect(world.made).toEqual([])
  })
})
