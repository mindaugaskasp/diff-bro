import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  activity,
  apps,
  clearActivity,
  connectApp,
  connection,
  home,
  inboxDirectory,
  isDiscarded,
  inboxList,
  inboxRead,
  installCli,
  profileDirectory,
  removeWorld,
  resetWorld,
  setConnection,
  world
} from './channelSubject'
import { toldFields } from './client'
import { keepActivity, setupFor } from './connectSubject'
import { type Profile, SCOPES, sessionOver, signedGrant, verifiedGrant } from './subject'

const KEY = randomBytes(32)
const allScopes = (isOn: boolean): Record<string, boolean> =>
  Object.fromEntries(SCOPES.map((scope) => [scope, isOn]))
const GRANT_FILE = join(profileDirectory, 'claude-grant.json')
const setup = setupFor(process.execPath, null)
const hasDesktop = process.platform !== 'linux'
// A CLI installed system-wide is found whatever the home folder holds.
const hasSystemCli = ['/opt/homebrew/bin/claude', '/usr/local/bin/claude'].some((path) =>
  existsSync(path)
)
// On Windows, under the APPDATA the subject names.
const desktopFolder =
  process.platform === 'win32'
    ? join(home, 'AppData', 'Roaming', 'Claude')
    : join(home, 'Library', 'Application Support', 'Claude')
const desktopConfig = join(desktopFolder, 'claude_desktop_config.json')

// A Claude client over the same profile, to put proposals in the inbox.
const client = (): Profile => ({
  directory: profileDirectory,
  key: KEY,
  snippetsText: null,
  vaultText: null,
  now: Date.now()
})

const grantOnDisk = (): unknown => JSON.parse(readFileSync(GRANT_FILE, 'utf8'))

async function propose(name: string): Promise<string> {
  const profile = client()
  writeFileSync(
    GRANT_FILE,
    JSON.stringify(signedGrant(KEY, { isEnabled: true, scopes: allScopes(true) }, 1))
  )
  const answer = await toldFields(sessionOver(profile), 'propose_snippet', {
    name,
    content: 'the body',
    language: 'sql',
    tags: ['db'],
    note: 'why'
  })
  return String(answer['proposalId'])
}

beforeEach(() => {
  resetWorld()
  world.key = KEY
})

afterAll(removeWorld)

describe('the connection, as Settings sees it', () => {
  it('is off, with every scope off, until the user turns it on', async () => {
    expect(await connection()).toEqual({
      isEnabled: false,
      scopes: allScopes(false),
      hasKeyError: false,
      setup: { cli: setup.cli, desktopJson: setup.desktopJson }
    })
  })

  it('says when the vault key cannot be read, and is off whatever the file holds', async () => {
    writeFileSync(
      GRANT_FILE,
      JSON.stringify(signedGrant(KEY, { isEnabled: true, scopes: allScopes(true) }, 1))
    )
    world.key = null
    expect(await connection()).toMatchObject({
      isEnabled: false,
      scopes: allScopes(false),
      hasKeyError: true
    })
  })

  it('is off for a grant file edited by hand', async () => {
    const signed = signedGrant(KEY, { isEnabled: false, scopes: allScopes(false) }, 1)
    writeFileSync(GRANT_FILE, JSON.stringify({ ...signed, enabled: true, scopes: allScopes(true) }))
    expect(await connection()).toMatchObject({ isEnabled: false, scopes: allScopes(false) })
  })

  it.each([
    [null],
    [undefined],
    ['on'],
    [7],
    [{}],
    [{ isEnabled: 'yes', scopes: {} }],
    [{ isEnabled: true }]
  ])('refuses to turn on with %j, and writes nothing', async (grant) => {
    expect(await setConnection(grant)).toEqual({ refusal: 'bad-request' })
    expect(existsSync(GRANT_FILE)).toBe(false)
  })

  it('refuses a grant whose scopes are not an object', async () => {
    expect(await setConnection({ isEnabled: true, scopes: null })).toEqual({
      refusal: 'bad-request'
    })
    expect(existsSync(GRANT_FILE)).toBe(false)
  })

  // Nothing can be signed without the key, so nothing is kept.
  it('refuses to turn on while the vault key cannot be read', async () => {
    world.key = null
    expect(await setConnection({ isEnabled: true, scopes: allScopes(true) })).toEqual({
      refusal: 'vault-key-unavailable'
    })
    expect(existsSync(GRANT_FILE)).toBe(false)
  })

  it('signs what the user allowed under the vault key, and answers what now holds', async () => {
    const scopes = { ...allScopes(false), snippets: true, admin: true }
    expect(await setConnection({ isEnabled: true, scopes })).toMatchObject({
      isEnabled: true,
      scopes: { ...allScopes(false), snippets: true },
      hasKeyError: false
    })
    expect(verifiedGrant(KEY, grantOnDisk())).toEqual({
      isEnabled: true,
      scopes: { ...allScopes(false), snippets: true }
    })
    expect(verifiedGrant(randomBytes(32), grantOnDisk()).isEnabled).toBe(false)
    expect(await setConnection({ isEnabled: false, scopes })).toMatchObject({
      isEnabled: false,
      scopes: allScopes(false)
    })
  })

  it('shows what Claude did, newest first, until the user clears it', async () => {
    const log = join(profileDirectory, 'claude-activity.jsonl')
    expect(await activity()).toEqual([])
    keepActivity(log, { when: 1, tool: 'list_snippets', touched: null })
    keepActivity(log, { when: 2, tool: 'get_snippet', touched: 'Prod schema' })
    expect(await activity()).toEqual([
      { when: 2, tool: 'get_snippet', touched: 'Prod schema' },
      { when: 1, tool: 'list_snippets', touched: null }
    ])
    await clearActivity()
    await clearActivity()
    expect(await activity()).toEqual([])
  })
})

describe('the inbox, as the window sees it', () => {
  it('is empty while the vault key cannot be read', async () => {
    await propose('Waiting')
    world.key = null
    expect(await inboxList()).toEqual([])
    expect(await inboxRead('anything')).toBeNull()
  })

  // The bodies stay in main until one is opened.
  it('lists what waits by its name and note, never its body', async () => {
    const id = await propose('Fix the query')
    const listed = await inboxList()
    expect(listed).toEqual([
      {
        id,
        kind: 'snippet',
        createdAt: listed[0]?.['createdAt'],
        expiresAt: Number(listed[0]?.['createdAt']) + 7 * 24 * 60 * 60 * 1000,
        name: 'Fix the query',
        note: 'why',
        language: 'sql',
        tags: ['db']
      }
    ])
    expect(JSON.stringify(listed)).not.toContain('the body')
  })

  it('opens one proposal by its id, and nothing for an id that is not one', async () => {
    const id = await propose('Fix the query')
    expect(await inboxRead(id)).toMatchObject({
      id,
      name: 'Fix the query',
      body: {
        name: 'Fix the query',
        content: 'the body',
        language: 'sql',
        tags: ['db'],
        note: 'why'
      }
    })
    for (const bad of [
      '',
      'x',
      '../claude-grant',
      `../claude-inbox/${id}`,
      id.toUpperCase(),
      7,
      null,
      {}
    ]) {
      expect(await inboxRead(bad)).toBeNull()
    }
    expect(await inboxRead('00000000-0000-0000-0000-000000000000')).toBeNull()
  })

  // The window names a proposal, never a file: nothing outside the inbox can go.
  it('discards one proposal by its id, and nothing that is not the place of one', async () => {
    const id = await propose('Fix the query')
    for (const bad of ['../claude-grant', '../claude-grant.json', `${id}/..`, '', null, 7]) {
      expect(await isDiscarded(bad)).toBe(false)
    }
    expect(existsSync(GRANT_FILE)).toBe(true)
    expect(await inboxList()).toHaveLength(1)
    expect(await isDiscarded(id)).toBe(true)
    expect(await isDiscarded(id)).toBe(true)
    expect(await inboxList()).toEqual([])
  })

  it('drops a proposal sealed under another key, or tampered with, on the way', async () => {
    const id = await propose('Fix the query')
    const file = join(inboxDirectory, `${id}.json`)
    const kept = readFileSync(file, 'utf8')
    expect(kept).toContain('"kind":"snippet"')
    writeFileSync(file, kept.replace('"kind":"snippet"', '"kind":"comparison"'))
    expect(await inboxList()).toEqual([])
    expect(existsSync(file)).toBe(false)
  })

  it('tells every window when the inbox changes', async () => {
    world.sent.length = 0
    await propose('New')
    await vi.waitFor(
      () => {
        expect(world.sent).toContain('inbox:changed')
      },
      { timeout: 3000 }
    )
  })
})

describe('the Claude apps, as Settings sees them', () => {
  const noDesktop = hasDesktop ? { isAvailable: false, status: 'absent' } : null

  it('are not there in an empty home', async () => {
    expect(await apps()).toEqual({
      code: { isAvailable: hasSystemCli, status: 'absent' },
      desktop: noDesktop
    })
  })

  it('say whether Claude Code holds this copy of the app, another, or none', async () => {
    installCli()
    const config = join(home, '.claude.json')
    writeFileSync(config, setup.desktopJson)
    expect((await apps()).code).toEqual({ isAvailable: true, status: 'current' })
    writeFileSync(config, '{"mcpServers":{"diffbro":{"command":"/old/Diff Bro","args":["mcp"]}}}')
    expect((await apps()).code.status).toBe('stale')
    writeFileSync(config, '{ nope')
    expect((await apps()).code.status).toBe('absent')
  })

  it.runIf(hasDesktop)('say whether Claude Desktop is installed and holds this app', async () => {
    mkdirSync(desktopFolder, { recursive: true })
    expect((await apps()).desktop).toEqual({ isAvailable: true, status: 'absent' })
    writeFileSync(desktopConfig, setup.desktopJson)
    expect((await apps()).desktop).toEqual({ isAvailable: true, status: 'current' })
  })
})

describe('connecting a Claude app', () => {
  it.each([['constructor'], ['shell'], ['../code'], [undefined], [7], [{ target: 'code' }]])(
    'refuses a target of %j before anything is asked',
    async (target) => {
      expect(await connectApp(target)).toEqual({ kind: 'refused', reason: 'bad-request' })
      expect(world.questions).toEqual([])
      expect(world.started).toEqual([])
    }
  )

  // The exact command is shown before it runs.
  it('asks first, showing what it will run, and a cancel runs nothing', async () => {
    installCli()
    expect(await connectApp('code')).toMatchObject({ kind: 'canceled' })
    expect(world.questions).toMatchObject([
      {
        message: 'Add Diff Bro to Claude Code?',
        detail: setup.cli,
        buttons: ['Connect', 'Cancel'],
        defaultId: 0,
        cancelId: 1
      }
    ])
    expect(world.started).toEqual([])
  })

  it.skipIf(hasSystemCli)(
    'refuses Claude Code when its CLI is not where an installer puts it',
    async () => {
      world.answers.push(true)
      expect(await connectApp('code')).toMatchObject({ kind: 'refused', reason: 'not-installed' })
      expect(world.started).toEqual([])
    }
  )

  // Arguments built in main, no shell, and no network asked of the user's own CLI.
  it('adds the server through the CLI of the user, at user scope', async () => {
    const cli = installCli()
    world.answers.push(true)
    expect(await connectApp('code')).toMatchObject({ kind: 'connected' })
    expect(world.started).toHaveLength(1)
    expect(world.started[0]).toMatchObject({
      file: cli,
      args: ['mcp', 'add', '--scope', 'user', 'diffbro', '--', process.execPath, 'mcp'],
      options: {
        cwd: home,
        timeout: 20_000,
        env: { CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1', DISABLE_AUTOUPDATER: '1' }
      }
    })
    expect(world.started[0]?.options['shell']).toBeFalsy()
  })

  it('removes an entry that is already there before adding its own', async () => {
    installCli()
    writeFileSync(
      join(home, '.claude.json'),
      '{"mcpServers":{"diffbro":{"command":"/old","args":[]}}}'
    )
    world.answers.push(true)
    await connectApp('code')
    expect(world.started.map((program) => program.args.slice(0, 2))).toEqual([
      ['mcp', 'remove'],
      ['mcp', 'add']
    ])
  })

  it('says so when the CLI fails', async () => {
    installCli()
    world.answers.push(true)
    world.shouldFail = true
    expect(await connectApp('code')).toMatchObject({ kind: 'refused', reason: 'cli-failed' })
  })

  it.runIf(hasDesktop)('refuses Claude Desktop when it is not installed', async () => {
    world.answers.push(true)
    expect(await connectApp('desktop')).toMatchObject({ kind: 'refused', reason: 'not-installed' })
    expect(world.questions[0]).toMatchObject({
      message: 'Add Diff Bro to Claude Desktop?',
      detail:
        "Adds a diffbro entry to Claude Desktop's settings file. Your other settings are kept, and the previous file is saved beside it as a backup."
    })
    expect(existsSync(desktopFolder)).toBe(false)
  })

  it.runIf(hasDesktop)('writes the config of Claude Desktop when there is none', async () => {
    mkdirSync(desktopFolder, { recursive: true })
    world.answers.push(true)
    expect(await connectApp('desktop')).toMatchObject({
      kind: 'connected',
      apps: { desktop: { isAvailable: true, status: 'current' } }
    })
    expect(readFileSync(desktopConfig, 'utf8')).toBe(`${setup.desktopJson}\n`)
    expect(existsSync(`${desktopConfig}.diffbro-backup`)).toBe(false)
    expect(world.started).toEqual([])
  })

  it.runIf(hasDesktop)(
    'merges into a config that is there, and keeps the old one beside it',
    async () => {
      mkdirSync(desktopFolder, { recursive: true })
      const before = '{"theme":"dark","mcpServers":{"other":{"command":"x"}}}'
      writeFileSync(desktopConfig, before)
      world.answers.push(true)
      expect(await connectApp('desktop')).toMatchObject({ kind: 'connected' })
      expect(readFileSync(`${desktopConfig}.diffbro-backup`, 'utf8')).toBe(before)
      expect(JSON.parse(readFileSync(desktopConfig, 'utf8'))).toEqual({
        theme: 'dark',
        mcpServers: {
          other: { command: 'x' },
          diffbro: { command: process.execPath, args: ['mcp'] }
        }
      })
      expect(existsSync(`${desktopConfig}.tmp`)).toBe(false)
    }
  )

  // Never written over, and no backup made of it either.
  it.runIf(hasDesktop)('leaves a config it cannot parse exactly as it is', async () => {
    mkdirSync(desktopFolder, { recursive: true })
    writeFileSync(desktopConfig, '{ nope')
    world.answers.push(true)
    expect(await connectApp('desktop')).toMatchObject({
      kind: 'refused',
      reason: 'unreadable-config'
    })
    expect(readFileSync(desktopConfig, 'utf8')).toBe('{ nope')
    expect(existsSync(`${desktopConfig}.diffbro-backup`)).toBe(false)
  })
})
