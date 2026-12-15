import { beforeEach, describe, expect, it, vi } from 'vitest'

interface FakeLauncher {
  isShown: boolean
  readonly webContents: {
    isBusy: boolean
    readonly messages: string[]
    isLoading: () => boolean
    send: (channel: string) => void
  }
  isVisible: () => boolean
  isDestroyed: () => boolean
  show: () => void
  hide: () => void
  focus: () => void
  setResizable: () => void
  setBounds: () => void
  setIgnoreMouseEvents: () => void
  ['getBounds']: () => object
}

const world = vi.hoisted((): { made: FakeLauncher[]; blur: () => void } => ({
  made: [],
  blur: (): void => undefined
}))

function fakeLauncher(): FakeLauncher {
  const launcher: FakeLauncher = {
    isShown: false,
    webContents: {
      isBusy: false,
      messages: [],
      isLoading: () => launcher.webContents.isBusy,
      send: (channel): void => {
        launcher.webContents.messages.push(channel)
      }
    },
    isVisible: () => launcher.isShown,
    isDestroyed: () => false,
    show: (): void => {
      launcher.isShown = true
    },
    hide: (): void => {
      launcher.isShown = false
    },
    focus: (): void => undefined,
    setResizable: (): void => undefined,
    setBounds: (): void => undefined,
    setIgnoreMouseEvents: (): void => undefined,
    ['getBounds']: () => ({ x: 0, y: 0, width: 760, height: 480 })
  }
  return launcher
}

const DISPLAY = {
  bounds: { x: 0, y: 0, width: 1440, height: 900 },
  workArea: { x: 0, y: 0, width: 1440, height: 900 }
}

vi.mock('electron', () => ({
  BrowserWindow: { ['getAllWindows']: (): FakeLauncher[] => world.made },
  screen: {
    ['getCursorScreenPoint']: (): object => ({ x: 10, y: 10 }),
    ['getAllDisplays']: (): object[] => [DISPLAY],
    ['getPrimaryDisplay']: (): object => DISPLAY
  }
}))
vi.mock('../../../../src/App/MainProcess/QuickLook/noteLauncher', () => ({
  noteLauncher: (): void => undefined
}))
vi.mock('../../../../src/App/MainProcess/QuickLook/buildLauncher', () => ({
  buildLauncher: (onBlur: (launcher: FakeLauncher) => void): FakeLauncher => {
    const launcher = fakeLauncher()
    world.made.push(launcher)
    world.blur = (): void => {
      onBlur(launcher)
    }
    return launcher
  }
}))

interface QuickLook {
  readonly toggle: () => void
  // The page's own request, once its fade has run.
  readonly hide: () => void
  readonly launcher: () => FakeLauncher
}

async function quickLook(): Promise<QuickLook> {
  vi.resetModules()
  world.made.length = 0
  const { toggleQuickLook } =
    await import('../../../../src/App/MainProcess/QuickLook/toggleQuickLook')
  const { dismissQuickLook } =
    await import('../../../../src/App/MainProcess/QuickLook/dismissQuickLook')
  return {
    toggle: toggleQuickLook,
    hide: dismissQuickLook,
    launcher: (): FakeLauncher => {
      const made = world.made[0]
      if (made === undefined) throw new Error('no launcher was made')
      return made
    }
  }
}

async function summonQuickLook(): Promise<QuickLook> {
  const shown = await quickLook()
  shown.toggle()
  return shown
}

beforeEach(() => {
  world.blur = (): void => undefined
})

describe('dismissing the launcher', () => {
  it('fades the card out and leaves the hide to the page', async () => {
    const shown = await summonQuickLook()
    shown.toggle()
    expect(shown.launcher().webContents.messages).toEqual(['quicklook:show', 'quicklook:dismiss'])
    expect(shown.launcher().isVisible()).toBe(true)
    shown.hide()
    expect(shown.launcher().isVisible()).toBe(false)
  })

  it('brings it back on a second press mid-fade', async () => {
    const shown = await summonQuickLook()
    shown.toggle()
    shown.toggle()
    expect(shown.launcher().webContents.messages).toEqual([
      'quicklook:show',
      'quicklook:dismiss',
      'quicklook:show'
    ])
    shown.toggle()
    expect(shown.launcher().webContents.messages.at(-1)).toBe('quicklook:dismiss')
  })

  it('fades again on the next press once the page has hidden it', async () => {
    const shown = await summonQuickLook()
    shown.toggle()
    shown.hide()
    shown.toggle()
    shown.toggle()
    expect(shown.launcher().webContents.messages).toEqual([
      'quicklook:show',
      'quicklook:dismiss',
      'quicklook:show',
      'quicklook:dismiss'
    ])
  })

  it('hides it at once while its page is still loading', async () => {
    const shown = await summonQuickLook()
    shown.launcher().webContents.isBusy = true
    shown.toggle()
    expect(shown.launcher().webContents.messages).toEqual(['quicklook:show'])
    expect(shown.launcher().isVisible()).toBe(false)
  })
})

describe('a click away from the launcher', () => {
  it('fades the card out', async () => {
    const shown = await summonQuickLook()
    world.blur()
    expect(shown.launcher().webContents.messages).toEqual(['quicklook:show', 'quicklook:dismiss'])
    expect(shown.launcher().isVisible()).toBe(true)
  })

  it('asks nothing of a launcher already hidden or fading', async () => {
    const shown = await summonQuickLook()
    world.blur()
    world.blur()
    shown.hide()
    world.blur()
    expect(shown.launcher().webContents.messages).toEqual(['quicklook:show', 'quicklook:dismiss'])
  })
})
