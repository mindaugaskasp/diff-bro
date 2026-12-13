import { describe, expect, it } from 'vitest'
import { AppConnectService } from '../../../../src/Modules/Claude/Application/AppConnectService'
import type {
  ClaudeApps,
  ConfigText
} from '../../../../src/Modules/Claude/Application/Ports/ClaudeApps'
import { claudeSetup } from '../../../../src/Modules/Claude/Domain/Setup/claudeSetup'

const SETUP = claudeSetup({ exePath: '/app/Diff Bro', appPath: null })
const STALE = '{"mcpServers":{"diffbro":{"command":"/old","args":["mcp"]}}}'

interface World {
  cli: string | null
  codeConfig: ConfigText
  isDesktopInstalled: boolean | null
  desktopConfig: ConfigText
  shouldCliFail: boolean
  willConfirm: boolean
  ran: string[][]
  kept: [string, string | null][]
  asked: unknown[][]
}

const world = (changes: Partial<World> = {}): World => ({
  cli: '/bin/claude',
  codeConfig: { text: null },
  isDesktopInstalled: true,
  desktopConfig: { text: null },
  shouldCliFail: false,
  willConfirm: true,
  ran: [],
  kept: [],
  asked: [],
  ...changes
})

function serviceOver(found: World): AppConnectService {
  const apps: ClaudeApps = {
    cliPath: () => found.cli,
    codeConfigText: () => found.codeConfig,
    isDesktopInstalled: () => found.isDesktopInstalled,
    desktopConfigText: () => found.desktopConfig,
    keepDesktopConfig: (merged, previous): void => {
      found.kept.push([merged, previous])
      Object.assign(found, { desktopConfig: { text: merged } })
    },
    runCli: (cli, args) => {
      found.ran.push([cli, ...args])
      return found.shouldCliFail ? Promise.reject(new Error('exit 1')) : Promise.resolve()
    }
  }
  return new AppConnectService({
    apps,
    setup: () => SETUP,
    isConfirmed: (...asked): Promise<boolean> => {
      found.asked.push(asked)
      return Promise.resolve(found.willConfirm)
    }
  })
}

describe('AppConnectService', () => {
  it('says what each app holds, and nothing of Claude Desktop where it does not ship', () => {
    const found = world({ codeConfig: { text: STALE }, desktopConfig: 'unreadable' })
    expect(serviceOver(found).state()).toEqual({
      code: { isAvailable: true, status: 'stale' },
      desktop: { isAvailable: true, status: 'unknown' }
    })
    const bare = world({ cli: null, isDesktopInstalled: null })
    expect(serviceOver(bare).state()).toEqual({
      code: { isAvailable: false, status: 'absent' },
      desktop: null
    })
  })

  it('touches nothing when the user says no', async () => {
    const found = world({ willConfirm: false })
    expect(await serviceOver(found).connect('code', 'window')).toMatchObject({
      ok: true,
      value: { kind: 'canceled' }
    })
    expect(found.asked).toEqual([['window', 'code', SETUP]])
    expect(found.ran).toEqual([])
    expect(found.kept).toEqual([])
  })

  it('adds the server through the CLI, removing an entry that is there first', async () => {
    const fresh = world()
    expect(await serviceOver(fresh).connect('code', null)).toMatchObject({
      ok: true,
      value: { kind: 'connected' }
    })
    expect(fresh.ran).toEqual([
      ['/bin/claude', 'mcp', 'add', '--scope', 'user', 'diffbro', '--', '/app/Diff Bro', 'mcp']
    ])
    const stale = world({ codeConfig: { text: STALE } })
    await serviceOver(stale).connect('code', null)
    expect(stale.ran.map((argv) => argv[2])).toEqual(['remove', 'add'])
  })

  it('says why Claude Code could not be connected', async () => {
    expect(await serviceOver(world({ cli: null })).connect('code', null)).toMatchObject({
      ok: false,
      error: { code: 'not-installed' }
    })
    const failing = world({ shouldCliFail: true })
    expect(await serviceOver(failing).connect('code', null)).toMatchObject({
      ok: false,
      error: { code: 'cli-failed', apps: { code: { isAvailable: true } } }
    })
  })

  it('merges into the config of Claude Desktop, handing over what was there', async () => {
    const before = '{"theme":"dark"}'
    const found = world({ desktopConfig: { text: before } })
    expect(await serviceOver(found).connect('desktop', null)).toMatchObject({
      ok: true,
      value: { kind: 'connected', apps: { desktop: { status: 'current' } } }
    })
    expect(found.kept).toHaveLength(1)
    expect(found.kept[0]?.[1]).toBe(before)
    expect(JSON.parse(found.kept[0]?.[0] ?? '')).toEqual({
      theme: 'dark',
      mcpServers: { diffbro: { command: '/app/Diff Bro', args: ['mcp'] } }
    })
    expect(found.ran).toEqual([])
  })

  it.each([
    ['not-installed', { isDesktopInstalled: false }],
    ['not-installed', { isDesktopInstalled: null }],
    ['unreadable-config', { desktopConfig: 'unreadable' as const }],
    ['unreadable-config', { desktopConfig: { text: '{ nope' } }],
    ['unreadable-config', { desktopConfig: { text: '{"mcpServers":[]}' } }]
  ])('refuses Claude Desktop with %s and writes nothing', async (code, changes) => {
    const found = world(changes)
    expect(await serviceOver(found).connect('desktop', null)).toMatchObject({
      ok: false,
      error: { code }
    })
    expect(found.kept).toEqual([])
  })
})
