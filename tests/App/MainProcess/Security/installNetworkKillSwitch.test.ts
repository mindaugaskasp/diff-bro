import { beforeEach, describe, expect, it, vi } from 'vitest'

type Listener = (...args: unknown[]) => unknown

interface SessionFake {
  readonly asked: string[]
  readonly handlers: Map<string, Listener>
  readonly events: Map<string, Listener>
  readonly webRequest: { onBeforeRequest: (listener: Listener) => void }
  setPermissionRequestHandler: (listener: Listener) => void
  setPermissionCheckHandler: (listener: Listener) => void
  setDevicePermissionHandler: (listener: Listener) => void
  on: (event: string, listener: Listener) => void
  setSpellCheckerEnabled: (isEnabled: boolean) => void
  setSpellCheckerLanguages: (languages: string[]) => void
  setSpellCheckerDictionaryDownloadURL: (url: string) => void
}

const sessionFake = (): SessionFake => {
  const asked: string[] = []
  const handlers = new Map<string, Listener>()
  const events = new Map<string, Listener>()
  const keep =
    (name: string) =>
    (listener: Listener): void => {
      handlers.set(name, listener)
    }
  return {
    asked,
    handlers,
    events,
    webRequest: { onBeforeRequest: keep('request') },
    setPermissionRequestHandler: keep('permission request'),
    setPermissionCheckHandler: keep('permission check'),
    setDevicePermissionHandler: keep('device permission'),
    on: (event, listener): void => {
      events.set(event, listener)
    },
    setSpellCheckerEnabled: (isEnabled): void => {
      asked.push(`spellchecker ${String(isEnabled)}`)
    },
    setSpellCheckerLanguages: (languages): void => {
      asked.push(`languages ${JSON.stringify(languages)}`)
    },
    setSpellCheckerDictionaryDownloadURL: (url): void => {
      asked.push(`dictionaries from ${url}`)
    }
  }
}

const world: { defaultSession: SessionFake; sessionCreated: ((made: SessionFake) => void)[] } = {
  defaultSession: sessionFake(),
  sessionCreated: []
}

vi.mock('electron', () => ({
  app: {
    isPackaged: true,
    on: (event: string, listener: (made: SessionFake) => void): void => {
      if (event === 'session-created') world.sessionCreated.push(listener)
    }
  },
  session: {
    get defaultSession(): SessionFake {
      return world.defaultSession
    }
  }
}))

const { installNetworkKillSwitch } =
  await import('../../../../src/App/MainProcess/Security/installNetworkKillSwitch')

const isRemote = (entry: string): boolean => /^dictionaries from (https?|wss?):/.test(entry)

const expectSilenced = (session: SessionFake): void => {
  expect(session.asked).toContain('spellchecker false')
  expect(session.asked).toContain('languages []')
  const downloads = session.asked.filter((entry) => entry.startsWith('dictionaries from '))
  expect(downloads).not.toEqual([])
  expect(downloads.filter(isRemote)).toEqual([])
}

function answerOf(session: SessionFake, name: string, ...given: unknown[]): unknown[] {
  const answers: unknown[] = []
  const listener = session.handlers.get(name)
  const returned = listener?.(...given, (verdict: unknown) => answers.push(verdict))
  return returned === undefined ? answers : [returned]
}

function requestVerdict(session: SessionFake, url: string): unknown[] {
  return answerOf(session, 'request', { url })
}

const expectFenced = (session: SessionFake): void => {
  expect(requestVerdict(session, 'https://example.com/')).toEqual([{ cancel: true }])
  expect(requestVerdict(session, 'diffbro://bundle/index.html')).toEqual([{ cancel: false }])
  expect(requestVerdict(session, 'file:///etc/hosts')).toEqual([{ cancel: true }])
  expect(answerOf(session, 'permission request', {}, 'media')).toEqual([false])
  expect(answerOf(session, 'permission check', {}, 'clipboard-read')).toEqual([false])
  expect(answerOf(session, 'device permission', { deviceType: 'usb' })).toEqual([false])
}

function chooserAnswer(
  session: SessionFake,
  event: string
): { isPrevented: boolean; given: unknown[] } {
  const told: { isPrevented: boolean; given: unknown[] } = { isPrevented: false, given: [] }
  const chooser = session.events.get(event)
  const prevent = (): void => {
    told.isPrevented = true
  }
  const record = (...given: unknown[]): void => {
    told.given = given
  }
  chooser?.({ preventDefault: prevent }, { deviceList: [{ deviceId: 'd1' }] }, record, record)
  return told
}

beforeEach(() => {
  world.defaultSession = sessionFake()
  world.sessionCreated.length = 0
})

describe('the kill switch silences the spellchecker, which downloads past webRequest', () => {
  it('turns it off on the default session with no language, and its downloads at no network', () => {
    installNetworkKillSwitch()
    expectSilenced(world.defaultSession)
  })

  it('turns it off on every session made afterwards', () => {
    installNetworkKillSwitch()
    const partition = sessionFake()
    for (const created of world.sessionCreated) created(partition)
    expectSilenced(partition)
  })
})

describe('the kill switch fences every session, not the default one alone', () => {
  it('cancels remote requests and refuses every permission, asked or checked, on the default session', () => {
    installNetworkKillSwitch()
    expectFenced(world.defaultSession)
  })

  it('does the same on a session made afterwards', () => {
    installNetworkKillSwitch()
    const partition = sessionFake()
    for (const created of world.sessionCreated) created(partition)
    expectFenced(partition)
  })

  it.each(['select-hid-device', 'select-serial-port', 'select-usb-device'])(
    'answers %s by choosing no device',
    (event) => {
      installNetworkKillSwitch()
      const told = chooserAnswer(world.defaultSession, event)
      expect(told.isPrevented).toBe(true)
      expect(told.given.filter((chosen) => chosen !== undefined && chosen !== '')).toEqual([])
    }
  )
})
