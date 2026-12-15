import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, posix } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { startCli } from '../../../../src/Modules/Cli/index'

let home = ''

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), 'diffbro-shim-route-test-'))
})

afterEach(() => {
  rmSync(home, { force: true, recursive: true })
})

interface Channels {
  readonly status: (request: unknown) => Promise<unknown>
  readonly install: (request: unknown) => Promise<unknown>
  readonly remove: (request: unknown) => Promise<unknown>
  readonly questions: string[]
}

function channelsWith(isConfirmed: boolean): Channels {
  const questions: string[] = []
  const { routes } = startCli({
    translate: (key) => key,
    splitRevision: () => null,
    syntaxes: [],
    shimPlace: () => ({ home, platform: 'linux', exePath: '/Applications/Diff Bro' }),
    isInstallConfirmed: () => {
      questions.push('install')
      return Promise.resolve(isConfirmed)
    }
  })
  const [status, install, remove] = routes
  if (!status || !install || !remove) throw new Error('the module has three routes')
  return {
    status: (request) => status.answer(request, {}),
    install: (request) => install.answer(request, {}),
    remove: (request) => remove.answer(request, {}),
    questions
  }
}

// The shim place says linux: its separators, whatever runs the test.
const target = (): string => posix.join(home, '.local', 'bin', 'diffbro')

describe('the shim channels', () => {
  it('are served under the names the preload invokes', () => {
    const { routes } = startCli({
      translate: (key) => key,
      splitRevision: () => null,
      syntaxes: [],
      shimPlace: () => ({ home, platform: 'linux' }),
      isInstallConfirmed: () => Promise.resolve(false)
    })
    expect(routes.map((served) => served.channel.name)).toEqual([
      'cli:status',
      'cli:install',
      'cli:remove'
    ])
  })

  it.each([[null], [42], ['install'], [[]]])(
    'refuse a request that is not an object: %j',
    async (request) => {
      const channels = channelsWith(true)
      await expect(channels.install(request)).rejects.toThrow()
      await expect(channels.status(request)).rejects.toThrow()
      await expect(channels.remove(request)).rejects.toThrow()
      expect(channels.questions).toEqual([])
      expect(existsSync(target())).toBe(false)
    }
  )

  // A compromised renderer must not be able to put a file on PATH silently.
  it('write nothing when the user declines, and say so', async () => {
    const channels = channelsWith(false)
    expect(await channels.install({})).toEqual({ ok: true, value: 'canceled' })
    expect(channels.questions).toEqual(['install'])
    expect(existsSync(target())).toBe(false)
  })

  it('ask once, then install, report and remove', async () => {
    const channels = channelsWith(true)
    expect(await channels.status({})).toMatchObject({ ok: true, value: { isInstalled: false } })
    expect(await channels.install({})).toEqual({ ok: true, value: 'installed' })
    expect(channels.questions).toEqual(['install'])
    expect(await channels.status({})).toEqual({
      ok: true,
      value: { isInstalled: true, target: target(), isOnPath: false, isStale: false }
    })
    expect(await channels.remove({})).toEqual({ ok: true, value: null })
    expect(existsSync(target())).toBe(false)
  })

  it('carry a refusal as its code', async () => {
    const channels = channelsWith(true)
    writeFileSync(join(home, '.local'), 'a file where the directory would go')
    expect(await channels.install({})).toEqual({ ok: false, error: 'write-failed' })
  })
})
