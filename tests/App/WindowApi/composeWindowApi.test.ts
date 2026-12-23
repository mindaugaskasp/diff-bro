import { describe, expect, it } from 'vitest'
import { composeWindowApi } from '../../../src/App/WindowApi/composeWindowApi'
import type { PreloadPorts } from '../../../src/App/WindowApi/Channel/PreloadPorts'

interface Wire {
  readonly invoked: unknown[][]
  readonly sentSync: unknown[][]
  readonly sent: unknown[][]
  readonly listeners: Map<string, (told: unknown) => void>
  droppedPath: string
}

function wiredPorts(): { wire: Wire; ports: PreloadPorts } {
  const wire: Wire = {
    invoked: [],
    sentSync: [],
    sent: [],
    listeners: new Map(),
    droppedPath: '/drops/notes.txt'
  }
  const ports: PreloadPorts = {
    invoke: async (name, request) => {
      wire.invoked.push([name, request])
      return Promise.resolve({ ok: true, value: true })
    },
    sendSync: (name, request) => {
      wire.sentSync.push([name, request])
      return { ok: true, value: '4.2.0' }
    },
    send: (name, message): void => {
      wire.sent.push([name, message])
    },
    listen: (name, listener) => {
      wire.listeners.set(name, listener)
      return (): void => void wire.listeners.delete(name)
    },
    pathForFile: () => wire.droppedPath
  }
  return { wire, ports }
}

function tell(wire: Wire, name: string, told?: unknown): void {
  const listener = wire.listeners.get(name)
  if (listener === undefined) throw new Error(`nothing listens on ${name}`)
  listener(told)
}

const unheard = (): void => undefined

describe('composeWindowApi', () => {
  it('asks the version once, while the window waits', () => {
    const { wire, ports } = wiredPorts()
    const api = composeWindowApi(ports)
    expect(api.appVersion).toBe('4.2.0')
    expect(wire.sentSync).toEqual([['app:version', {}]])
  })

  it('forwards a module call to its channel', async () => {
    const { wire, ports } = wiredPorts()
    const api = composeWindowApi(ports)
    await api.trustedKeys({})
    await api.startRun({ language: 'python', code: 'print(1)' })
    await api.openLink('https://example.com')
    await api.openClaudeLink('https://claude.ai/new')
    await api.captureImage({ rect: { x: 0, y: 0, width: 1, height: 1 } })
    await api.hashText({ text: 'abc' })
    await api.claudeConnection({})
    await api.backupConfig({ passphrase: 'pw' })
    expect(wire.invoked.map(([name]) => name)).toEqual([
      'share:listTrusted',
      'run:start',
      'link:open',
      'link:openClaude',
      'image:capture',
      'hash:text',
      'claude:connection',
      'config:backup'
    ])
  })

  it('registers a dropped file with main before handing its path back', () => {
    const { wire, ports } = wiredPorts()
    const api = composeWindowApi(ports)
    expect(api.getPathForFile(new File([], 'notes.txt'))).toBe('/drops/notes.txt')
    expect(wire.invoked).toEqual([['file:allowDropPath', { path: '/drops/notes.txt' }]])
  })

  it('registers nothing for a file with no path', () => {
    const { wire, ports } = wiredPorts()
    wire.droppedPath = ''
    const api = composeWindowApi(ports)
    expect(api.getPathForFile(new File([], 'pasted.txt'))).toBe('')
    expect(wire.invoked).toEqual([])
  })

  it('hands what main pushes to the listener, payload alone', () => {
    const { wire, ports } = wiredPorts()
    const api = composeWindowApi(ports)
    const heard: unknown[][] = []
    const hear =
      (name: string) =>
      (told: unknown): void => {
        heard.push([name, told])
      }
    api.onRunOutput(hear('output'))
    api.onRunExit(hear('exit'))
    api.onMenuAction(hear('menu'))
    api.onFullScreenChange(hear('fullscreen'))
    api.onQuickLookOpen(hear('open'))
    api.onCliCommand(hear('cli'))
    api.onFileReading(hear('reading'))
    tell(wire, 'run:output', { chunk: 'a' })
    tell(wire, 'run:exit', { code: 0 })
    tell(wire, 'menu:action', 'swap')
    tell(wire, 'window:fullscreen', true)
    tell(wire, 'quicklook:openInMain', { kind: 'snippet', id: '7' })
    tell(wire, 'cli:command', { name: 'raise' })
    tell(wire, 'file:reading', undefined)
    expect(heard).toEqual([
      ['output', { chunk: 'a' }],
      ['exit', { code: 0 }],
      ['menu', 'swap'],
      ['fullscreen', true],
      ['open', { kind: 'snippet', id: '7' }],
      ['cli', { name: 'raise' }],
      ['reading', undefined]
    ])
  })

  it('tells a summons and a changed inbox with no payload at all', () => {
    const { wire, ports } = wiredPorts()
    const api = composeWindowApi(ports)
    const heard: unknown[][] = []
    api.onQuickLookShow((...given: unknown[]) => {
      heard.push(['show', ...given])
    })
    api.onQuickLookDismiss((...given: unknown[]) => {
      heard.push(['dismiss', ...given])
    })
    api.onInboxChanged((...given: unknown[]) => {
      heard.push(['inbox', ...given])
    })
    tell(wire, 'quicklook:show', 'ignored')
    tell(wire, 'quicklook:dismiss', 'ignored')
    tell(wire, 'inbox:changed', 'ignored')
    expect(heard).toEqual([['show'], ['dismiss'], ['inbox']])
  })

  it('hands back, for every event, the way to stop hearing it', () => {
    const { wire, ports } = wiredPorts()
    const api = composeWindowApi(ports)
    const stops = [
      api.onRunOutput(unheard),
      api.onRunExit(unheard),
      api.onMenuAction(unheard),
      api.onFullScreenChange(unheard),
      api.onQuickLookOpen(unheard),
      api.onCliCommand(unheard),
      api.onFileReading(unheard),
      api.onQuickLookShow(unheard),
      api.onQuickLookDismiss(unheard),
      api.onInboxChanged(unheard),
      api.onAppUpdated(unheard),
      api.onLanChanged(unheard),
      api.onLanPairing(unheard),
      api.onLanItemArrived(unheard),
      api.onLanItemsChanged(unheard),
      api.onLanRevoked(unheard)
    ]
    expect(wire.listeners.size).toBe(stops.length)
    for (const stop of stops) stop()
    expect(wire.listeners.size).toBe(0)
  })

  it('reads a newer bundle as its version text', () => {
    const { wire, ports } = wiredPorts()
    const api = composeWindowApi(ports)
    const versions: string[] = []
    api.onAppUpdated((version) => {
      versions.push(version)
    })
    tell(wire, 'app:updated', 5)
    expect(versions).toEqual(['5'])
  })

  it('says it is ready for terminal commands, and when a chord is being captured', () => {
    const { wire, ports } = wiredPorts()
    const api = composeWindowApi(ports)
    api.cliReady()
    api.quickLookCapturingShortcut(true)
    api.quickLookCapturingShortcut('yes')
    expect(wire.sent).toEqual([
      ['cli:ready', undefined],
      ['quicklook:capturing-shortcut', true],
      ['quicklook:capturing-shortcut', false]
    ])
  })
})
