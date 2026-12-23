import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  HOME,
  closeRouting,
  cliPort,
  commandsSent,
  eventsOf,
  mergePort,
  newPage,
  quitApp,
  rendererReady,
  settle,
  startRouting,
  world
} from './routeSubject'

afterEach(closeRouting)

const EXE = '/opt/diffbro/diffbro'
// Where a path the shell gave resolves on the running platform: /work is D:\work on Windows.
const atWork = (name: string): string => resolve('/work', name)
const COMPARE = { name: 'compare', files: [atWork('a.json'), atWork('b.json')], transient: false }

describe('a launch that delivers nothing', () => {
  it('reports a malformed command in the terminal, and tells the renderer nothing', async () => {
    const routing = await startRouting()
    const page = newPage()
    rendererReady(page)
    routing.routeCliArgv([EXE, 'frobnicate'], '/work')
    expect(eventsOf('stderr')).toEqual(['Unknown command: frobnicate\n'])
    expect(commandsSent(page)).toEqual([])
    expect(eventsOf('allow')).toEqual([])
  })

  it('drops a launch that carried no command', async () => {
    const routing = await startRouting()
    const page = newPage()
    rendererReady(page)
    routing.routeCliArgv([EXE], '/work')
    expect(commandsSent(page)).toEqual([])
    expect(world.events).toEqual([])
  })

  it('opens nothing for an Open With that names no file', async () => {
    const routing = await startRouting()
    for (const files of [undefined, null, [], ['', '  '], [7, null]]) routing.routeOpenWith(files)
    expect(world.events).toEqual([])
  })
})

describe('the queue a command waits in for the renderer', () => {
  it('keeps the last command until the renderer says it is listening, then hands it over once', async () => {
    const routing = await startRouting()
    routing.registerCliIpc()
    routing.routeOpenWith(['/work/first.txt'])
    routing.routeOpenWith(['/work/second.txt'])
    const page = newPage()
    rendererReady(page)
    rendererReady(page)
    expect(commandsSent(page)).toEqual([{ name: 'open-with', files: ['/work/second.txt'] }])
  })

  it('hands a command straight to a renderer that is listening', async () => {
    const routing = await startRouting()
    routing.registerCliIpc()
    const page = newPage()
    rendererReady(page)
    routing.routeOpenWith(['/work/a.txt'])
    expect(commandsSent(page)).toEqual([{ name: 'open-with', files: ['/work/a.txt'] }])
  })

  it('queues again once the renderer that listened is gone', async () => {
    const routing = await startRouting()
    routing.registerCliIpc()
    const gone = newPage()
    rendererReady(gone)
    gone.isGone = true
    routing.routeOpenWith(['/work/a.txt'])
    expect(commandsSent(gone)).toEqual([])
    const next = newPage()
    rendererReady(next)
    expect(commandsSent(next)).toEqual([{ name: 'open-with', files: ['/work/a.txt'] }])
  })

  it('raises the main window for each delivery, and notes it in the log', async () => {
    const routing = await startRouting()
    routing.registerCliIpc()
    routing.routeOpenWith(['/work/a.txt'])
    rendererReady(newPage())
    routing.routeOpenWith(['/work/b.txt'])
    const logged = eventsOf('log').map((line): unknown => JSON.parse(line))
    expect(logged).toEqual([
      {
        source: 'cli',
        level: 'info',
        message: 'deliver open-with',
        context: { live: false, win: true }
      },
      {
        source: 'cli',
        level: 'info',
        message: 'deliver open-with',
        context: { live: true, win: true }
      }
    ])
    expect(
      eventsOf('focus').length + world.events.filter((event) => event === 'focus').length
    ).toBe(2)
  })

  it('still queues when there is no main window to raise', async () => {
    const routing = await startRouting()
    routing.registerCliIpc()
    world.hasWindow = false
    routing.routeOpenWith(['/work/a.txt'])
    expect(world.events).not.toContain('focus')
    expect(JSON.parse(eventsOf('log')[0] ?? '{}')).toMatchObject({
      context: { live: false, win: false }
    })
    const page = newPage()
    rendererReady(page)
    expect(commandsSent(page)).toHaveLength(1)
  })
})

describe('the paths a command carries', () => {
  it('vouches for each Open With file before the renderer hears of it', async () => {
    const routing = await startRouting()
    routing.registerCliIpc()
    const page = newPage()
    rendererReady(page)
    routing.routeOpenWith(['/work/a.txt', '', '/work/b.txt'])
    expect(world.events.filter((event) => !/^(log |sweep)/.test(event))).toEqual([
      'allow /work/a.txt',
      'allow /work/b.txt',
      'focus'
    ])
    expect(commandsSent(page)).toEqual([
      { name: 'open-with', files: ['/work/a.txt', '/work/b.txt'] }
    ])
  })

  it.each([
    ['/in/from-ana.diffbro', 'import-shared-diff'],
    ['/in/ana.diffbrokey', 'add-trusted-key']
  ])('hands %s to its own flow, vouched for like any other path', async (path, name) => {
    const routing = await startRouting()
    routing.registerCliIpc()
    const page = newPage()
    rendererReady(page)
    routing.routeOpenWith([path])
    expect(eventsOf('allow')).toEqual([path])
    expect(commandsSent(page)).toEqual([{ name, path }])
  })

  it('reads a double-clicked sealed diff out of a second launch’s argv', async () => {
    const routing = await startRouting()
    routing.registerCliIpc()
    const page = newPage()
    rendererReady(page)
    routing.routeCliArgv([EXE, './from-ana.diffbro'], '/work')
    expect(commandsSent(page)).toEqual([
      { name: 'import-shared-diff', path: atWork('from-ana.diffbro') }
    ])
  })

  it('reads a path-only launch as an Open With, resolved against the shell’s folder', async () => {
    const routing = await startRouting()
    routing.registerCliIpc()
    const page = newPage()
    rendererReady(page)
    routing.routeCliArgv([EXE, './notes.txt'], '/work')
    expect(commandsSent(page)).toEqual([{ name: 'open-with', files: [atWork('notes.txt')] }])
    expect(eventsOf('allow')).toEqual([atWork('notes.txt')])
  })

  it('reads several files as one Open With, which the parser alone would call unknown', async () => {
    const routing = await startRouting()
    routing.registerCliIpc()
    const page = newPage()
    rendererReady(page)
    routing.routeCliArgv([EXE, '/notes/a.txt', '/notes/b.txt'], '/work')
    expect(eventsOf('stderr')).toEqual([])
    expect(commandsSent(page)).toEqual([
      { name: 'open-with', files: [resolve('/notes/a.txt'), resolve('/notes/b.txt')] }
    ])
  })

  it('resolves against the app’s own folder when the shell’s is not known', async () => {
    const routing = await startRouting()
    routing.registerCliIpc()
    const page = newPage()
    rendererReady(page)
    routing.routeCliArgv([EXE, './notes.txt'])
    expect(commandsSent(page)).toEqual([
      { name: 'open-with', files: [resolve(process.cwd(), 'notes.txt')] }
    ])
  })

  it('reads a dev run’s entry script as the app, not as a file to open', async () => {
    const entry = '/repo/diff-bro/out/main/index.js'
    const routing = await startRouting({ isPackaged: false, argv: ['/repo/electron', entry] })
    routing.registerCliIpc()
    const page = newPage()
    rendererReady(page)
    routing.routeCliArgv(['/repo/electron', entry, './notes.txt'], '/work')
    routing.routeCliArgv(['/repo/electron', entry], '/work')
    expect(commandsSent(page)).toEqual([{ name: 'open-with', files: [atWork('notes.txt')] }])
  })

  it('vouches for both sides of a comparison, resolved against the shell’s folder', async () => {
    const routing = await startRouting()
    routing.registerCliIpc()
    const page = newPage()
    rendererReady(page)
    routing.routeCliArgv([EXE, 'compare', 'a.json', 'b.json'], '/work')
    expect(eventsOf('allow')).toEqual([atWork('a.json'), atWork('b.json')])
    expect(commandsSent(page)).toEqual([COMPARE])
  })

  it('opens one file named to `open` as an Open With', async () => {
    const routing = await startRouting()
    routing.registerCliIpc()
    const page = newPage()
    rendererReady(page)
    routing.routeCliArgv([EXE, 'open', 'a.json'], '/work')
    expect(commandsSent(page)).toEqual([{ name: 'open-with', files: [atWork('a.json')] }])
    expect(eventsOf('allow')).toEqual([atWork('a.json')])
  })
})

describe('a side read out of a git revision', () => {
  it('becomes a file before the renderer hears of the comparison', async () => {
    const routing = await startRouting()
    routing.registerCliIpc()
    const page = newPage()
    rendererReady(page)
    world.revisionFile = { file: '/tmp/diffbro-rev/a.json' }
    routing.routeCliArgv([EXE, 'compare', 'HEAD~1:src/a.json', 'b.json'], '/work')
    await settle()
    expect(eventsOf('fileAt')).toEqual(['{"revision":"HEAD~1","relPath":"src/a.json"} /work'])
    expect(eventsOf('allow')).toEqual(['/tmp/diffbro-rev/a.json', atWork('b.json')])
    expect(commandsSent(page)).toEqual([
      { name: 'compare', files: ['/tmp/diffbro-rev/a.json', atWork('b.json')], transient: false }
    ])
  })

  it('is read in the app’s own folder when the shell’s is not known', async () => {
    const routing = await startRouting()
    world.revisionFile = { file: '/tmp/diffbro-rev/a.json' }
    routing.routeCliArgv([EXE, 'compare', 'HEAD:a.json', '/work/b.json'])
    await settle()
    expect(eventsOf('fileAt')).toEqual([`{"revision":"HEAD","relPath":"a.json"} ${process.cwd()}`])
  })

  it.each([
    ['not-a-repo', 'cliErrors.not-a-repo'],
    ['no-such-revision', 'cliErrors.no-such-revision'],
    ['not-in-revision', 'cliErrors.not-in-revision'],
    ['something-else', 'cliErrors.not-a-repo']
  ])('tells the terminal why when git answers %s, and delivers nothing', async (error, key) => {
    const routing = await startRouting()
    routing.registerCliIpc()
    const page = newPage()
    rendererReady(page)
    world.revisionFile = { error }
    routing.routeCliArgv([EXE, 'compare', 'HEAD:a.json', 'HEAD:b.json'], '/work')
    await settle()
    expect(eventsOf('stderr')).toEqual([`${key}\n`])
    expect(eventsOf('fileAt')).toHaveLength(1)
    expect(eventsOf('allow')).toEqual([])
    expect(commandsSent(page)).toEqual([])
  })

  it('says the path was refused when vouching for it throws', async () => {
    const routing = await startRouting()
    world.revisionFile = new Error('refused')
    routing.routeCliArgv([EXE, 'compare', 'HEAD:a.json', 'b.json'], '/work')
    await settle()
    expect(eventsOf('stderr')).toEqual(['cliErrors.refused\n'])
  })
})

describe('the verbs main answers itself', () => {
  it('raises the main window for `open` with no file, and delivers nothing', async () => {
    const routing = await startRouting()
    routing.registerCliIpc()
    const page = newPage()
    rendererReady(page)
    world.events.length = 0
    routing.routeCliArgv([EXE, 'open'], '/work')
    expect(world.events).toEqual(['focus'])
    expect(commandsSent(page)).toEqual([])
    world.hasWindow = false
    routing.routeCliArgv([EXE, 'open'], '/work')
    expect(world.events).toEqual(['focus'])
  })

  it('shows a mergetool launch’s merge, and tells the terminal why one is refused', async () => {
    const routing = await startRouting()
    routing.registerCliIpc()
    const page = newPage()
    rendererReady(page)
    const shown = { name: 'merge', fileName: 'a.txt', content: 'x', conflicts: [], at: 0 }
    world.launched = { kind: 'shown', shown }
    routing.routeCliArgv([EXE, 'mergetool', 'L', 'R', 'M'], '/work')
    await settle()
    world.launched = { kind: 'refused', key: 'cliErrors.mergeRefused' }
    routing.routeCliArgv([EXE, 'mergetool', 'L', 'R', 'M'], '/work')
    await settle()
    world.launched = { kind: 'released' }
    routing.routeCliArgv([EXE, 'mergetool', 'L', 'R', 'M'], '/work')
    await settle()
    expect(eventsOf('launch')).toEqual([atWork('M'), atWork('M'), atWork('M')])
    expect(commandsSent(page)).toEqual([shown])
    expect(eventsOf('stderr')).toEqual(['cliErrors.mergeRefused\n'])
  })

  it('delivers `clipboard save` with the clipboard’s text', async () => {
    const routing = await startRouting()
    routing.registerCliIpc()
    const page = newPage()
    rendererReady(page)
    world.clipboardText = 'copied text'
    routing.routeCliArgv([EXE, 'clipboard', 'save'], '/work')
    await vi.waitFor(() => {
      expect(commandsSent(page)).toEqual([{ name: 'clipboard-save', text: 'copied text' }])
    })
  })

  it('holds `backup`’s destination in main, where the zip alone reads it', async () => {
    const routing = await startRouting()
    routing.registerCliIpc()
    const page = newPage()
    rendererReady(page)
    routing.routeCliArgv([EXE, 'backup', 'out.zip'], '/work')
    expect(commandsSent(page)).toEqual([{ name: 'backup', path: atWork('out.zip') }])
    const { BACKUP_ARCHIVE: backupArchive } =
      await import('../../../src/App/MainProcess/Backup/backupArchive')
    const zippedTo: string[] = []
    backupArchive.lend({
      sealConfig: async () => Promise.resolve('sealed'),
      openConfig: async () => Promise.resolve({ ok: true, value: {} }),
      zipArchive: (target) => {
        zippedTo.push(target)
        return { ok: true, value: target }
      }
    })
    backupArchive.archive.zipArchive('blob')
    expect(zippedTo).toEqual([atWork('out.zip')])
  })

  it('delivers a new snippet as the launching process built it, never parsed again', async () => {
    const routing = await startRouting()
    routing.registerCliIpc()
    const page = newPage()
    rendererReady(page)
    const carried = { name: 'new-snippet', flags: {}, draft: { name: 'n', body: 'b' } }
    routing.routeCliArgv([EXE, 'frobnicate'], '/work', carried)
    routing.routeCliArgv([EXE, 'compare', 'a.json', 'b.json'], '/work', {
      name: 'compare',
      files: []
    })
    expect(commandsSent(page)).toEqual([carried, COMPARE])
    expect(eventsOf('stderr')).toEqual([])
  })

  it('delivers any other command as it was read', async () => {
    const routing = await startRouting()
    routing.registerCliIpc()
    const page = newPage()
    rendererReady(page)
    routing.routeCliArgv([EXE, 'create', 'snippet'], '/work')
    expect(commandsSent(page)).toEqual([{ name: 'create-snippet' }])
    expect(eventsOf('allow')).toEqual([])
  })
})

describe('git’s leftovers', () => {
  it('are swept when main starts listening and again as the app quits', async () => {
    const routing = await startRouting()
    routing.registerCliIpc()
    expect(
      eventsOf('sweep').length + world.events.filter((event) => event === 'sweep').length
    ).toBe(1)
    quitApp()
    expect(world.events.filter((event) => event === 'sweep')).toHaveLength(2)
  })
})

describe('what the terminal command and git’s tool are lent', () => {
  it('places the shim for the packaged executable alone', async () => {
    await startRouting()
    expect(cliPort('shimPlace')).toEqual({
      exePath: EXE,
      home: HOME,
      entryPath: null,
      platform: process.platform
    })
    expect(mergePort('installing')).toEqual({
      home: HOME,
      platform: process.platform,
      executable: EXE,
      entry: null
    })
  })

  it('carries the app folder with Electron in a dev run', async () => {
    await startRouting({ isPackaged: false })
    expect(cliPort('shimPlace')).toMatchObject({ entryPath: '/repo/diff-bro' })
    expect(mergePort('installing')).toMatchObject({ entry: '/repo/diff-bro' })
  })

  it('keeps git’s leftovers in the OS’s temporary folder', async () => {
    await startRouting()
    expect(mergePort('leftoversFolder')).toBe(tmpdir())
  })

  it('asks before putting a shim on PATH or registering with git, and goes on only on Continue', async () => {
    await startRouting()
    await expect(cliPort('isInstallConfirmed')).resolves.toBe(false)
    await expect(mergePort('isRegisterConfirmed')).resolves.toBe(false)
    world.pressed = 1
    await expect(cliPort('isInstallConfirmed')).resolves.toBe(true)
    await expect(mergePort('isRegisterConfirmed')).resolves.toBe(true)
    world.pressed = 2
    await expect(cliPort('isInstallConfirmed')).resolves.toBe(false)
    const question = {
      type: 'question',
      buttons: ['common.cancel', 'dialog.continue'],
      defaultId: 1,
      cancelId: 0
    }
    expect(world.confirmations).toEqual([
      { ...question, message: 'dialog.cliInstall.message', detail: 'dialog.cliInstall.detail' },
      { ...question, message: 'dialog.gitRegister.message', detail: 'dialog.gitRegister.detail' },
      { ...question, message: 'dialog.cliInstall.message', detail: 'dialog.cliInstall.detail' },
      { ...question, message: 'dialog.gitRegister.message', detail: 'dialog.gitRegister.detail' },
      { ...question, message: 'dialog.cliInstall.message', detail: 'dialog.cliInstall.detail' }
    ])
  })
})
