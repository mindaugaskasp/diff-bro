import { afterEach, describe, expect, it } from 'vitest'
import {
  advance,
  archiveLent,
  askedStoreText,
  becomeReady,
  closeToTrayOf,
  closeWindow,
  emitApp,
  endLaunch,
  events,
  exits,
  launch,
  lentTranslate,
  lockPayloads,
  loggedRecords,
  offerLent,
  hasTakenOverOpenFile,
  quickLookOpener,
  cliRoutings,
  startedBackup,
  stderr,
  stdout,
  tellRendererReady,
  trayLent
} from './bootSubject'

const DRAFT = { name: 'greeting', language: 'auto', content: 'hello\nthere', tags: ['cli'] }

const READY_ORDER = [
  'killSwitch',
  'locale de',
  'menu',
  'sweepLeftovers',
  'startModules',
  'archive lent',
  'offer lent',
  'bundleUpdate',
  'window show=true',
  'attachCloseToTray 0',
  'quickLook Alt+Space',
  'tray',
  'lanStart',
  'discardDraft null',
  'sweepDrafts',
  'routeCli',
  'on activate'
]

const SETTINGS = { locale: 'de', quickLookShortcut: 'Alt+Space', closeToTray: true }

const after = (marker: string): readonly string[] => events().slice(events().indexOf(marker) + 1)

const isBefore = (first: string, second: string): boolean => {
  const firstAt = events().indexOf(first)
  return firstAt !== -1 && firstAt < events().indexOf(second)
}

afterEach(() => {
  endLaunch()
})

describe('what main does at import', () => {
  it('applies the headless switches, the dev profile and the crash hooks before anything else', async () => {
    await launch()
    expect(events().slice(0, 3)).toEqual(['headless', 'dev profile', 'crashHooks'])
  })

  it('listens for a file the OS opens before the app is ready', async () => {
    await launch()
    expect(events()[3]).toBe('on open-file')
  })

  it('marks a quit as real before any window closes, and listens for the last window closing', async () => {
    await launch()
    expect(events()).toContain('on before-quit')
    expect(events()).toContain('on window-all-closed')
    emitApp('before-quit')
    expect(events().at(-1)).toBe('markQuitting')
  })

  it('starts nothing that needs the app until it is ready', async () => {
    await launch({ settings: SETTINGS })
    expect(events()).not.toContain('killSwitch')
    expect(events()).not.toContain('menu')
    expect(events().some((event) => event.startsWith('window'))).toBe(false)
  })
})

describe('the boot order once ready', () => {
  it('installs the kill switch first, chooses the locale before the menu, starts the modules before any window', async () => {
    await launch({ settings: SETTINGS })
    await becomeReady()
    expect(after('whenReady')).toEqual(READY_ORDER)
  })

  it('stops the whole startup when the kill switch cannot be installed', async () => {
    await launch({ settings: { ...SETTINGS, killSwitchFails: true } })
    await expect(becomeReady()).rejects.toThrow('no session')
    expect(after('whenReady')).toEqual(['killSwitch'])
  })

  it('logs a step that fails and carries on with the rest', async () => {
    await launch({ settings: { ...SETTINGS, menuFails: true } })
    await becomeReady()
    expect(after('whenReady')).toEqual(READY_ORDER)
    expect(loggedRecords()).toHaveLength(1)
    expect(loggedRecords()[0]?.source).toBe('main')
    expect(loggedRecords()[0]?.message).toBe('Startup step menu failed: menu broke')
    expect(String(loggedRecords()[0]?.stack)).toContain('menu broke')
  })

  it('reads the locale from the kept settings', async () => {
    await launch({ settings: { locale: 'lt' } })
    await becomeReady()
    expect(events()).toContain('locale lt')
  })

  it('brings up a login-item launch in the tray: the window is built but not shown', async () => {
    await launch({ words: ['--hidden'], settings: SETTINGS })
    await becomeReady()
    expect(events()).toContain('window show=false')
    expect(events()).not.toContain('window show=true')
  })
})

describe('what the modules are lent', () => {
  it('lends the terminal route the renderer saying it is listening', async () => {
    await launch({ settings: SETTINGS })
    await becomeReady()
    tellRendererReady('page-7')
    expect(events().at(-1)).toBe('rendererReady page-7')
  })

  it("lends main's translation", async () => {
    await launch({ settings: SETTINGS })
    await becomeReady()
    expect(lentTranslate('menu.file')).toBe('menu.file')
  })

  it('lends the started backup to the archive, and its due check to the offer', async () => {
    await launch({ settings: SETTINGS })
    await becomeReady()
    expect(archiveLent()).toBe(startedBackup())
    offerLent()?.()
    expect(events().at(-1)).toBe('backupIfDue')
  })
})

describe('main windows', () => {
  it('asks the settings at close time whether closing hides to the tray', async () => {
    await launch({ settings: SETTINGS })
    await becomeReady()
    expect(closeToTrayOf(0)).toBe(true)
  })

  it('takes the launcher down with a main window that closes', async () => {
    await launch({ settings: SETTINGS })
    await becomeReady()
    closeWindow(0)
    expect(events().at(-1)).toBe('launcherDestroy')
  })

  it('hands quick look a way to open another main window, wired the same way', async () => {
    await launch({ settings: SETTINGS })
    await becomeReady()
    quickLookOpener()?.({ show: true })
    expect(events().slice(-2)).toEqual(['window show=true', 'attachCloseToTray 1'])
  })

  it("hands the tray the way to a main window and quick look's toggle", async () => {
    await launch({ settings: SETTINGS })
    await becomeReady()
    trayLent()?.openMainWindow()
    expect(events().at(-1)).toBe('ensureMainWindow')
    trayLent()?.toggleQuickLook()
    expect(events().at(-1)).toBe('toggleQuickLook')
  })

  it('raises a main window when the app is activated', async () => {
    await launch({ settings: SETTINGS })
    await becomeReady()
    emitApp('activate')
    expect(events().at(-1)).toBe('ensureMainWindow')
  })

  it('quits when the last window closes, except on macOS', async () => {
    await launch({ platform: 'linux' })
    emitApp('window-all-closed')
    expect(events().at(-1)).toBe('quit')
    endLaunch()
    await launch({ platform: 'darwin' })
    emitApp('window-all-closed')
    expect(events()).not.toContain('quit')
  })
})

describe('files the OS opens with the app', () => {
  it('prevents the default and holds a file opened before ready until the windows are up', async () => {
    await launch({ settings: SETTINGS })
    expect(hasTakenOverOpenFile('/docs/early.txt')).toBe(true)
    expect(hasTakenOverOpenFile('/docs/second.txt')).toBe(true)
    expect(events().some((event) => event.startsWith('openWith'))).toBe(false)
    await becomeReady()
    expect(isBefore('routeCli', 'openWith /docs/early.txt,/docs/second.txt')).toBe(true)
    expect(isBefore('openWith /docs/early.txt,/docs/second.txt', 'on activate')).toBe(true)
  })

  it('batches a file opened once running, 150ms at a time', async () => {
    await launch({ settings: SETTINGS })
    await becomeReady()
    expect(hasTakenOverOpenFile('/docs/late.txt')).toBe(true)
    expect(events().slice(-2)).toEqual(['batched 150', 'openWith /docs/late.txt'])
  })

  it('routes nothing when no file arrived before ready', async () => {
    await launch({ settings: SETTINGS })
    await becomeReady()
    expect(events().some((event) => event.startsWith('openWith'))).toBe(false)
  })
})

describe('the single-instance lock', () => {
  it('is asked with this build and no draft for a plain launch', async () => {
    await launch()
    expect(lockPayloads()).toEqual([{ version: '9.9.9', draftPath: null }])
    expect(isBefore('lock', 'whenReady')).toBe(true)
  })

  it('when lost, logs the hand-over and quits a tick later, starting nothing', async () => {
    await launch({ isLockWon: false, settings: SETTINGS })
    expect(loggedRecords()).toEqual([
      { source: 'cli', level: 'info', message: 'lock lost, handing over to the running app' }
    ])
    expect(events()).not.toContain('quit')
    expect(events()).not.toContain('whenReady')
    expect(events()).not.toContain('on second-instance')
    advance(149)
    expect(events()).not.toContain('quit')
    advance(1)
    expect(events().at(-1)).toBe('quit')
  })

  it('listens for a second launch only once the lock is won', async () => {
    await launch()
    expect(isBefore('lock', 'on second-instance')).toBe(true)
    expect(isBefore('on second-instance', 'whenReady')).toBe(true)
  })

  it('relaunches from the replaced bundle when a different build launches over it', async () => {
    await launch({ settings: SETTINGS })
    await becomeReady()
    emitApp('second-instance', {}, ['/opt/diffbro/electron'], '/work', { version: '10.0.0' })
    expect(events().slice(-2)).toEqual(['relaunch', 'exit 0'])
    expect(cliRoutings()).toHaveLength(1)
  })

  it('routes a second launch of the same build to a main window, with its argv and folder', async () => {
    await launch({ settings: SETTINGS })
    await becomeReady()
    const argv = ['/opt/diffbro/electron', 'compare', 'a.txt', 'b.txt']
    emitApp('second-instance', {}, argv, '/work', { version: '9.9.9', draftPath: null })
    expect(events().slice(-3)).toEqual(['ensureMainWindow', 'takeDraft null', 'routeCli'])
    expect(cliRoutings().at(-1)).toEqual({ argv, cwd: '/work', command: null })
    expect(loggedRecords().at(-1)).toEqual({
      source: 'cli',
      level: 'info',
      message: 'second launch received',
      context: { args: 4 }
    })
  })

  it('routes a second launch that carried no payload', async () => {
    await launch({ settings: SETTINGS })
    await becomeReady()
    emitApp('second-instance', {}, ['/opt/diffbro/electron'], '/work')
    expect(events().slice(-3)).toEqual(['ensureMainWindow', 'takeDraft undefined', 'routeCli'])
  })

  it('routes the draft a second launch typed, read from the file it named', async () => {
    await launch({ settings: SETTINGS, handedDraft: DRAFT })
    await becomeReady()
    emitApp('second-instance', {}, ['/opt/diffbro/electron', 'create', 'snippet', '-i'], '/work', {
      version: '9.9.9',
      draftPath: '/drafts/one.json'
    })
    expect(events()).toContain('takeDraft /drafts/one.json')
    expect(cliRoutings().at(-1)?.command).toEqual({ name: 'new-snippet', draft: DRAFT })
  })
})

describe('the terminal command at a cold launch', () => {
  it('routes the command this process was launched with, in this folder', async () => {
    await launch({ words: ['compare', 'left.txt', 'right.txt'], settings: SETTINGS })
    await becomeReady()
    const [routing] = cliRoutings()
    expect(routing?.argv).toEqual(['/opt/diffbro/electron', 'compare', 'left.txt', 'right.txt'])
    expect(routing?.cwd).toBe(process.cwd())
    expect(routing?.command).toMatchObject({ name: 'compare' })
  })

  it('prints help for a known topic and exits 0', async () => {
    await launch({ words: ['help', 'compare'] })
    expect(stdout()).toMatch(/\n$/)
    expect(stdout().length).toBeGreaterThan(1)
    expect(exits()[0]).toBe(0)
    expect(stderr()).toBe('')
  })

  it('prints help for an unknown topic and exits 1', async () => {
    await launch({ words: ['help', 'nonsense'] })
    expect(stdout().length).toBeGreaterThan(1)
    expect(exits()[0]).toBe(1)
  })

  it('answers a malformed command with the error and the usage on stderr, and exits 1', async () => {
    await launch({ words: ['frobnicate', 'now'] })
    expect(stderr()).toMatch(/^Unknown command: frobnicate now\n\n[\s\S]+\n$/)
    expect(exits()[0]).toBe(1)
    expect(stdout()).toBe('')
  })

  it('treats paths with no verb as an Open with, not an error', async () => {
    await launch({ words: ['./notes.txt'], isPackaged: true, settings: SETTINGS })
    expect(exits()).toEqual([])
    expect(stderr()).toBe('')
    await becomeReady()
    expect(cliRoutings()[0]?.argv).toEqual(['/opt/diffbro/electron', './notes.txt'])
  })

  it('unpackaged, reads the entry script as the app and not as a file to open', async () => {
    await launch({ words: ['/src/build/main/index.js', 'frobnicate'] })
    expect(exits()).toEqual([1])
    endLaunch()
    await launch({ words: ['/src/build/main/index.js', './notes.txt'] })
    expect(exits()).toEqual([])
  })

  it('unpackaged, a lone path is the entry script: nothing to open and nothing wrong', async () => {
    await launch({ words: ['./notes.txt'], isPackaged: false, settings: SETTINGS })
    expect(exits()).toEqual([])
    await becomeReady()
    expect(cliRoutings()[0]?.command).toBeNull()
  })
})

describe('new snippet, typed in the terminal', () => {
  const newSnippetWords = ['create', 'snippet', '--interactive']

  it('asks before the lock, stages the draft and prints the hand-off line on stdout', async () => {
    await launch({ words: newSnippetWords, typedDraft: DRAFT })
    expect(isBefore('askForDraft', 'stageDraft')).toBe(true)
    expect(isBefore('stageDraft', 'lock')).toBe(true)
    expect(stdout()).toContain('cliPrompt.handedOver')
    expect(stdout()).toMatch(/\n$/)
    expect(lockPayloads()).toEqual([{ version: '9.9.9', draftPath: 'staged-draft-path' }])
  })

  it('reads the snippet library only when the prompt asks for it', async () => {
    await launch({ words: newSnippetWords, typedDraft: DRAFT })
    expect(events()).not.toContain('storeText snippets')
    expect(askedStoreText()).toBe('[]')
    expect(events()).toContain('storeText snippets')
  })

  it('discards its own staged draft once it wins the lock', async () => {
    await launch({ words: newSnippetWords, typedDraft: DRAFT, settings: SETTINGS })
    await becomeReady()
    expect(events()).toContain('discardDraft staged-draft-path')
    expect(cliRoutings()[0]?.command).toMatchObject({ name: 'new-snippet', draft: DRAFT })
  })

  it('says there is nothing to save and exits 1 when nothing was typed', async () => {
    await launch({ words: newSnippetWords })
    expect(stderr()).toBe('cliPrompt.nothingToSave\n')
    expect(exits()[0]).toBe(1)
    expect(events()).not.toContain('stageDraft')
  })

  it('asks nothing for any other command', async () => {
    await launch({ words: ['compare', 'a.txt', 'b.txt'] })
    expect(events()).not.toContain('askForDraft')
  })
})

describe('the launch branches', () => {
  it('runs `diffbro mcp` without the lock and without the app', async () => {
    await launch({ words: ['mcp'] })
    expect(events()).toContain('mcp')
    expect(events()).not.toContain('lock')
    expect(events()).not.toContain('whenReady')
  })

  it.each(['remote-debugging-port', 'remote-debugging-pipe'])(
    'refuses a packaged launch with --%s: exits 1 before the lock',
    async (name) => {
      await launch({ isPackaged: true, switches: [name] })
      expect(exits()).toEqual([1])
      expect(events()).not.toContain('lock')
      expect(events()).not.toContain('mcp')
    }
  )

  it('lets an unpackaged launch keep its debugging port: e2e needs it', async () => {
    await launch({ isPackaged: false, switches: ['remote-debugging-port'] })
    expect(exits()).toEqual([])
    expect(events()).toContain('lock')
  })

  it('refuses a packaged debug launch even for mcp', async () => {
    await launch({ isPackaged: true, switches: ['remote-debugging-pipe'], words: ['mcp'] })
    expect(events()).not.toContain('mcp')
  })
})
