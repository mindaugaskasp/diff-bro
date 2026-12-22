import { describe, expect, it } from 'vitest'
import { ConnectionService } from '../../../../src/Modules/Claude/Application/ConnectionService'
import type { ClaudeFiles } from '../../../../src/Modules/Claude/Application/Ports/ClaudeFiles'
import type { Inbox, Proposal } from '../../../../src/Modules/Claude/Application/Ports/Inbox'
import { claudeSetup } from '../../../../src/Modules/Claude/Domain/Setup/claudeSetup'
import { signGrant } from '../../../../src/Modules/Claude/Infrastructure/signGrant'
import { verifyGrant } from '../../../../src/Modules/Claude/Infrastructure/verifyGrant'
import { KEY, grantWith } from '../fakes'
import type { Logged } from '../../../../src/Modules/Claude/Application/Ports/Logged'

const PROPOSAL: Proposal = {
  id: 'p1',
  kind: 'snippet',
  createdAt: 1,
  expiresAt: 9,
  body: { name: 'Fix', content: 'the body' }
}
const SUMMARY = {
  id: 'p1',
  kind: 'snippet',
  createdAt: 1,
  expiresAt: 9,
  name: 'Fix',
  note: '',
  language: null,
  tags: []
}

interface World {
  key: Uint8Array | null
  record: unknown
  logged: Logged[]
  discarded: string[]
}

function serviceOver(world: World): ConnectionService {
  const files: ClaudeFiles = {
    grantRecord: () => world.record,
    keepGrantRecord: (record): void => {
      Object.assign(world, { record })
    },
    logActivity: (entry): void => {
      world.logged.push(entry)
    },
    activity: () => world.logged,
    clearActivity: (): void => {
      world.logged.splice(0)
    }
  }
  const inbox: Inbox = {
    propose: () => null,
    proposals: (_key, now) => (now === 77 ? [PROPOSAL] : []),
    proposal: (_key, id) => (id === 'p1' ? PROPOSAL : null),
    isDiscarded: (id) => world.discarded.push(id) > 0 && id === 'p1',
    summary: () => SUMMARY
  }
  return new ConnectionService({
    vaultKey: () => Promise.resolve(world.key),
    seal: { sign: signGrant, verify: verifyGrant },
    files,
    inbox,
    setup: () => claudeSetup({ exePath: '/app/Diff Bro', appPath: null }),
    now: () => 77
  })
}

const world = (key: Uint8Array | null = KEY): World => ({
  key,
  record: null,
  logged: [],
  discarded: []
})

describe('ConnectionService', () => {
  it('is off without the key, and says so', async () => {
    const locked = world(null)
    locked.record = signGrant(KEY, grantWith('snippets'), 1)
    expect(await serviceOver(locked).state()).toMatchObject({ isEnabled: false, hasKeyError: true })
  })

  it('shows only the two ways to connect by hand, never the command itself', async () => {
    const { setup } = await serviceOver(world()).state()
    expect(Object.keys(setup)).toEqual(['cli', 'desktopJson'])
    expect(setup.cli).toBe('claude mcp add --scope user diffbro -- "/app/Diff Bro" "mcp"')
  })

  it('keeps nothing without the key', async () => {
    const locked = world(null)
    expect(await serviceOver(locked).change({ isEnabled: true, scopes: {} })).toEqual({
      ok: false,
      error: 'vault-key-unavailable'
    })
    expect(locked.record).toBeNull()
  })

  it('signs a change at the time it was made, and answers what now holds', async () => {
    const open = world()
    const changed = await serviceOver(open).change({
      isEnabled: true,
      scopes: { diffs: true, admin: true, compare: 'yes' }
    })
    expect(changed).toMatchObject({
      ok: true,
      value: { isEnabled: true, hasKeyError: false, scopes: grantWith('diffs').scopes }
    })
    expect(open.record).toMatchObject({ enabled: true, at: 77 })
    expect(verifyGrant(KEY, open.record)).toEqual(grantWith('diffs'))
  })

  it('shows and clears what Claude did', () => {
    const open = world()
    open.logged = [{ when: 1, tool: 'get_snippet', touched: 'Fix' }]
    const service = serviceOver(open)
    expect(service.activity()).toEqual([{ when: 1, tool: 'get_snippet', touched: 'Fix' }])
    service.clearActivity()
    expect(service.activity()).toEqual([])
  })

  it('lists what waits by its summary, and nothing without the key', async () => {
    expect(await serviceOver(world()).proposals()).toEqual([SUMMARY])
    expect(await serviceOver(world(null)).proposals()).toEqual([])
  })

  it('opens one proposal with its body, and nothing without the key', async () => {
    expect(await serviceOver(world()).proposal('p1')).toEqual({ ...SUMMARY, body: PROPOSAL.body })
    expect(await serviceOver(world()).proposal('p2')).toBeNull()
    expect(await serviceOver(world(null)).proposal('p1')).toBeNull()
  })

  it('discards by id through the inbox alone', () => {
    const open = world()
    expect(serviceOver(open).isDiscarded('p1')).toBe(true)
    expect(serviceOver(open).isDiscarded('../x')).toBe(false)
    expect(open.discarded).toEqual(['p1', '../x'])
  })
})
