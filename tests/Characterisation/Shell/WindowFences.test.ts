import { describe, expect, it } from 'vitest'
import { type WindowProbe, openMainWindow, openQuickLook } from './glueSubject'

const DEV_SERVER = 'http://localhost:5173'

const ELSEWHERE = [
  'https://example.com/',
  'http://localhost:5173/',
  'file:///etc/passwd',
  'file:///app/out/renderer/index.html',
  'about:blank',
  'javascript:alert(1)',
  'data:text/html,<p>hi</p>'
]

const OPEN_REQUESTS = [
  'https://example.com/',
  'https://claude.ai/',
  'file:///etc/passwd',
  'about:blank',
  `${DEV_SERVER}/`
]

const PRELOAD = /[/\\]preload[/\\]index\.js$/

const hardenedPreferences = (isPackaged: boolean): object => ({
  ['contextIsolation']: true,
  ['nodeIntegration']: false,
  ['sandbox']: true,
  ['devTools']: !isPackaged,
  ['spellcheck']: false
})

type Opener = (devUrl?: string) => Promise<WindowProbe>

const WINDOWS: readonly (readonly [string, Opener])[] = [
  ['the main window', openMainWindow],
  ['the quick look window', openQuickLook]
]

describe.each(WINDOWS)('%s', (_name, open) => {
  it('is sandboxed and isolated, with no Node, DevTools or spellchecker in a packaged build', async () => {
    const { preload, ...fences } = (await open()).webPreferences
    expect(preload).toMatch(PRELOAD)
    expect(fences).toEqual(hardenedPreferences(true))
  })

  it('keeps the same fences in a dev run, with DevTools on', async () => {
    const { preload, ...fences } = (await open(DEV_SERVER)).webPreferences
    expect(preload).toMatch(PRELOAD)
    expect(fences).toEqual(hardenedPreferences(false))
  })

  it('denies every request to open another window', async () => {
    for (const isDev of [false, true]) {
      const window = await open(isDev ? DEV_SERVER : undefined)
      for (const url of OPEN_REQUESTS) expect(window.openAnswer(url)).toEqual({ action: 'deny' })
    }
  })

  it('may not navigate anywhere in a packaged build', async () => {
    const window = await open()
    for (const url of ELSEWHERE) expect(window.isNavigationPrevented(url)).toBe(true)
  })

  it('may not navigate anywhere when the dev URL is empty', async () => {
    const window = await open('')
    for (const url of ELSEWHERE) expect(window.isNavigationPrevented(url)).toBe(true)
  })

  it('may navigate only within the dev server in a dev run', async () => {
    const window = await open(DEV_SERVER)
    expect(window.isNavigationPrevented(`${DEV_SERVER}/`)).toBe(false)
    expect(window.isNavigationPrevented(`${DEV_SERVER}/quicklook.html`)).toBe(false)
    for (const url of ELSEWHERE.filter((elsewhere) => !elsewhere.startsWith(DEV_SERVER))) {
      expect(window.isNavigationPrevented(url)).toBe(true)
    }
  })
})

describe('what a window loads', () => {
  it('is the bundled page in a packaged build, served by the bundle scheme, never a file', async () => {
    const main = await openMainWindow()
    expect(main.loadedFile).toBeNull()
    expect(main.loadedUrl).toBe('diffbro://bundle/index.html')
    const quickLook = await openQuickLook()
    expect(quickLook.loadedFile).toBeNull()
    expect(quickLook.loadedUrl).toBe('diffbro://bundle/quicklook.html#native')
  })

  it('tells the quick look page how its card changes size', async () => {
    for (const [platform, route] of [
      ['linux', 'native'],
      ['darwin', 'overlay'],
      ['win32', 'overlay']
    ] as const) {
      expect((await openQuickLook(undefined, platform)).loadedUrl).toBe(
        `diffbro://bundle/quicklook.html#${route}`
      )
      expect((await openQuickLook(DEV_SERVER, platform)).loadedUrl).toBe(
        `${DEV_SERVER}/quicklook.html#${route}`
      )
    }
  })

  it('is the dev server in a dev run', async () => {
    const main = await openMainWindow(DEV_SERVER)
    expect(main.loadedUrl).toBe(DEV_SERVER)
    expect(main.loadedFile).toBeNull()
    expect((await openQuickLook(DEV_SERVER)).loadedUrl).toBe(`${DEV_SERVER}/quicklook.html#native`)
  })
})
