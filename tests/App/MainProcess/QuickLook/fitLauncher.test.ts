import { describe, expect, it, vi } from 'vitest'

interface FakeLauncher {
  readonly steps: string[]
  isDestroyed: () => boolean
  setResizable: (isResizable: boolean) => void
  setBounds: (bounds: object) => void
  ['getBounds']: () => object
}

const world = vi.hoisted((): { made: FakeLauncher[] } => ({ made: [] }))

vi.mock('electron', () => ({ BrowserWindow: {} }))
vi.mock('../../../../src/App/MainProcess/QuickLook/buildLauncher', () => ({
  buildLauncher: (): FakeLauncher => {
    const launcher: FakeLauncher = {
      steps: [],
      isDestroyed: () => false,
      setResizable: (isResizable): void => {
        launcher.steps.push(`setResizable ${String(isResizable)}`)
      },
      setBounds: (bounds): void => {
        launcher.steps.push(`setBounds ${JSON.stringify(bounds)}`)
      },
      ['getBounds']: () => ({ x: 340, y: 118, width: 760, height: 480 })
    }
    world.made.push(launcher)
    return launcher
  }
}))

interface Fitting {
  readonly fit: (size: { width: number; height: number }) => void
  readonly summon: () => FakeLauncher
}

// The route is read once, as the module loads, so each case loads it afresh.
async function fittingOn(platform: string): Promise<Fitting> {
  vi.resetModules()
  world.made.length = 0
  const original = Object.getOwnPropertyDescriptor(process, 'platform')
  Object.defineProperty(process, 'platform', { ['value']: platform, configurable: true })
  try {
    const { fitLauncher } = await import('../../../../src/App/MainProcess/QuickLook/fitLauncher')
    const held = (await import('../../../../src/App/MainProcess/QuickLook/launcher')).LAUNCHER
    return {
      fit: fitLauncher,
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

describe('fitting the launcher window to its card', () => {
  it('resizes the window on Linux, its top and middle kept', async () => {
    const fitting = await fittingOn('linux')
    const launcher = fitting.summon()
    fitting.fit({ width: 600, height: 300 })
    expect(launcher.steps).toEqual([
      'setResizable true',
      'setBounds {"x":420,"y":118,"width":600,"height":300}',
      'setResizable false'
    ])
  })

  it('never grows the window past the full card, whatever size the page asks for', async () => {
    const fitting = await fittingOn('linux')
    const launcher = fitting.summon()
    fitting.fit({ width: 8000, height: 8000 })
    expect(launcher.steps).toContain('setBounds {"x":340,"y":118,"width":760,"height":480}')
  })

  it('leaves the window still where it lets clicks through round the card', async () => {
    for (const platform of ['darwin', 'win32']) {
      const fitting = await fittingOn(platform)
      const launcher = fitting.summon()
      fitting.fit({ width: 600, height: 300 })
      expect(launcher.steps).toEqual([])
    }
  })

  it('makes no window when none was summoned', async () => {
    const fitting = await fittingOn('linux')
    fitting.fit({ width: 600, height: 300 })
    expect(world.made).toEqual([])
  })
})
