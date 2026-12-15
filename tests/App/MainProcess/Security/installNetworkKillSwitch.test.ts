import { beforeEach, describe, expect, it, vi } from 'vitest'

type Listener = (...args: never[]) => void

interface SessionFake {
  readonly asked: string[]
  readonly webRequest: { onBeforeRequest: (listener: Listener) => void }
  setPermissionRequestHandler: (listener: Listener) => void
  setSpellCheckerEnabled: (isEnabled: boolean) => void
  setSpellCheckerLanguages: (languages: string[]) => void
  setSpellCheckerDictionaryDownloadURL: (url: string) => void
}

const sessionFake = (): SessionFake => {
  const asked: string[] = []
  return {
    asked,
    webRequest: { onBeforeRequest: (): void => undefined },
    setPermissionRequestHandler: (): void => undefined,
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
