import { randomBytes } from 'node:crypto'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  becomeReady,
  closeMcp,
  isRefusal,
  emitApp,
  endInput,
  permissionAnswer,
  repliesOf,
  requestAnswer,
  requestLine,
  send,
  settle,
  startMcp,
  toldOf,
  toolLine,
  world
} from './mcpSubject'
import { snippetBindingV2 } from '../../../src/Modules/Vault/Domain/snippetBindingV2'
import { sealText } from '../../../src/Modules/Vault/Infrastructure/sealText'
import { SCOPES, diffEntry, keepGrant, proposalsOf, snippetEntry } from './subject'

afterEach(closeMcp)

const propose = (changes: Readonly<Record<string, unknown>>): string =>
  toolLine('propose_snippet', { name: 'n', content: 'c', ...changes })

const KEY = randomBytes(32)

// A snippet sealed under the binding that holds its flag, kept as one that is not secret.
function boundSnippet(id: string, isSecret: boolean): Record<string, unknown> {
  const aad = snippetBindingV2({ id, salt: `s-${id}`, createdAt: 1, isSecret })
  const box = sealText(KEY, `body ${id}`, aad)
  const entry = { id, aadSalt: `s-${id}`, createdAt: 1, name: `name ${id}`, tags: [] }
  return { ...entry, binding: 2, ['secret']: false, ...box }
}
const EVERYTHING = {
  isEnabled: true,
  scopes: Object.fromEntries(SCOPES.map((scope) => [scope, true]))
}
const BUNDLE_EXECUTABLE = '/Applications/Diff Bro.app/Contents/MacOS/Diff Bro'

function grantEverything(): void {
  world.key = KEY
  world.profile.key = KEY
  keepGrant(world.profile, EVERYTHING)
}

const namesOf = (told: unknown): unknown[] =>
  Array.isArray(told) ? told.map((row: Record<string, unknown>) => row['name']) : []

describe('diffbro mcp: what it never does', () => {
  it('writes no log line to stdout, the protocol channel: logs go to stderr', async () => {
    const launched = await startMcp()
    console.log('a log line')
    console.info('an info line')
    console.warn('a warning')
    expect(launched.written).toEqual([])
    expect(launched.stderr).toEqual([['a log line'], ['an info line'], ['a warning']])
  })

  it('answers nothing and installs nothing before the app is ready', async () => {
    const launched = await startMcp()
    world.input.write(`${requestLine('ping')}\n`)
    await settle(() => false)
    expect(launched.written).toEqual([])
    expect(world.security.beforeRequest).toBeNull()
    expect(world.keyReads).toBe(0)
  })

  it('blocks every request and denies every permission once ready, before any answer', async () => {
    await startMcp()
    await becomeReady()
    expect(requestAnswer('https://example.com/')).toEqual({ cancel: true })
    expect(requestAnswer('wss://example.com/')).toEqual({ cancel: true })
    expect(requestAnswer('file:///tmp/x')).toEqual({ cancel: true })
    expect(requestAnswer('diffbro://bundle/index.html')).toEqual({ cancel: false })
    expect(permissionAnswer()).toBe(false)
  })

  it('starts nothing and listens for no launch off macOS', async () => {
    await startMcp({ platform: 'linux', execPath: BUNDLE_EXECUTABLE })
    expect(world.calls.filter((call) => call.startsWith('on '))).toEqual([])
    expect(world.launches).toEqual([])
  })

  it('shows no Dock icon, and minds no Dock where there is none', async () => {
    await startMcp({ platform: 'darwin' })
    expect(world.calls).toContain('dock hide')
    await startMcp({ platform: 'linux', hasDock: false })
    expect(world.calls).not.toContain('dock hide')
  })
})

describe('diffbro mcp: where it keeps its browser state', () => {
  it('keeps its session data apart from the app, under the profile', async () => {
    await startMcp()
    expect(world.calls).toContain(
      `setPath sessionData ${join(world.profile.directory, 'mcp-session')}`
    )
  })
})

describe('diffbro mcp: the conversation', () => {
  it('answers each request with one JSON line on stdout', async () => {
    const launched = await startMcp()
    await becomeReady()
    await send(launched, requestLine('initialize', { protocolVersion: '2025-06-18' }))
    await send(launched, requestLine('ping'))
    const replies = repliesOf(launched)
    expect(
      launched.written.every((line) => line.endsWith('\n') && !line.slice(0, -1).includes('\n'))
    ).toBe(true)
    expect(replies).toHaveLength(2)
    expect(replies[0]?.['result']).toMatchObject({ serverInfo: { version: '7.7.7' } })
    expect(replies[1]).toMatchObject({ jsonrpc: '2.0', result: {} })
  })

  it('writes nothing for a notification', async () => {
    const launched = await startMcp()
    await becomeReady()
    await send(
      launched,
      JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }),
      false
    )
    expect(launched.written).toEqual([])
  })

  it('quits when the Claude app closes its end', async () => {
    const launched = await startMcp()
    await becomeReady()
    await send(launched, requestLine('ping'))
    expect(world.calls).not.toContain('quit')
    await endInput()
    expect(world.calls.filter((call) => call === 'quit')).toEqual(['quit'])
  })

  it('reads stdin by its file descriptor on Windows, where Electron reports it ended', async () => {
    const launched = await startMcp({ platform: 'win32' })
    await becomeReady()
    await send(launched, requestLine('ping'))
    expect(world.opened).toEqual([[null, { fd: 0, autoClose: false }]])
    expect(launched.written).toHaveLength(1)
  })

  it('reads process.stdin itself elsewhere', async () => {
    const launched = await startMcp({ platform: 'darwin' })
    await becomeReady()
    await send(launched, requestLine('ping'))
    expect(world.opened).toEqual([])
    expect(launched.written).toHaveLength(1)
  })
})

describe('diffbro mcp: the vault key', () => {
  it('asks the vault again on every request while it has no key, never making one', async () => {
    const launched = await startMcp()
    await becomeReady()
    await send(launched, toolLine('list_snippets'))
    world.isVaultLocked = true
    await send(launched, toolLine('list_snippets'))
    expect(world.keyReads).toBe(2)
    expect(toldOf(repliesOf(launched)[1])).not.toEqual([])
  })

  it('keeps the key once the app has made one, and asks no more', async () => {
    const launched = await startMcp()
    await becomeReady()
    world.stores.set('snippets', JSON.stringify({ entries: [snippetEntry(KEY, 'one')] }))
    await send(launched, toolLine('list_snippets'))
    grantEverything()
    await send(launched, toolLine('list_snippets'))
    await send(launched, toolLine('list_snippets'))
    expect(world.keyReads).toBe(2)
    expect(namesOf(toldOf(repliesOf(launched)[2]))).toEqual(['name one'])
  })
})

describe('diffbro mcp: the library it reads', () => {
  it('lists snippets from the snippet store and saved diffs from the vault store', async () => {
    const launched = await startMcp()
    grantEverything()
    world.stores.set('snippets', JSON.stringify({ entries: [snippetEntry(KEY, 'snip')] }))
    world.stores.set('vault', JSON.stringify({ entries: [diffEntry(KEY, 'kept')] }))
    await becomeReady()
    await send(launched, toolLine('list_snippets'))
    await send(launched, toolLine('list_saved_diffs'))
    const [snippets, diffs] = repliesOf(launched).map(toldOf)
    expect(namesOf(snippets)).toEqual(['name snip'])
    expect(namesOf(diffs)).toEqual(['diff kept'])
  })

  it('reads a snippet sealed under the binding that holds its flag, and never one whose flag was flipped', async () => {
    const launched = await startMcp()
    grantEverything()
    const entries = [boundSnippet('open', false), boundSnippet('unmasked', true)]
    world.stores.set('snippets', JSON.stringify({ entries }))
    await becomeReady()
    await send(launched, toolLine('get_snippet', { id: 'open' }))
    await send(launched, toolLine('get_snippet', { id: 'unmasked' }))
    const [opened, flipped] = repliesOf(launched).map(toldOf)
    expect(JSON.stringify(opened)).toContain('body open')
    expect(JSON.stringify(flipped)).not.toContain('body unmasked')
  })

  it('keeps a proposed snippet’s language only when the editor knows it, and refuses too deep a tag', async () => {
    const launched = await startMcp()
    grantEverything()
    await becomeReady()
    await send(launched, propose({ language: 'brainfuck' }))
    await send(launched, propose({ language: 'sql' }))
    await send(launched, propose({ tags: ['a/b/c/d/e/f/g/h/i/j/k'] }))
    const refused = repliesOf(launched).map(isRefusal)
    expect(refused).toEqual([false, false, true])
    // Two proposals made in the same millisecond keep no order between them.
    const languages = proposalsOf(world.profile).map((proposal) => proposal.body['language'])
    expect(languages).toHaveLength(2)
    expect(new Set(languages)).toEqual(new Set([null, 'sql']))
  })
})

describe('diffbro mcp: a launch macOS hands it by mistake', () => {
  it('passes a Dock click to the app bundle as a new launch, with nothing of its own', async () => {
    await startMcp({ platform: 'darwin', execPath: BUNDLE_EXECUTABLE })
    world.calls.length = 0
    emitApp('activate')
    expect(world.launches).toEqual([
      { file: '/usr/bin/open', args: ['-n', '-a', '/Applications/Diff Bro.app'], hasCallback: true }
    ])
    expect(world.calls).toEqual(['dock hide'])
  })

  it('passes on only the files macOS sent, gathered into one launch', async () => {
    await startMcp({ platform: 'darwin', execPath: BUNDLE_EXECUTABLE })
    const prevented: string[] = []
    const event = { preventDefault: (): void => void prevented.push('prevented') }
    emitApp('open-file', event, '/notes/a.txt')
    emitApp('open-file', event, '/notes/b.txt')
    expect(world.launches).toEqual([])
    await settle(() => world.launches.length > 0)
    expect(prevented).toEqual(['prevented', 'prevented'])
    expect(world.launches).toEqual([
      {
        file: '/usr/bin/open',
        args: ['-n', '-a', '/Applications/Diff Bro.app', '--args', '/notes/a.txt', '/notes/b.txt'],
        hasCallback: true
      }
    ])
  })

  it('passes nothing on for an executable outside an app bundle', async () => {
    await startMcp({ platform: 'darwin', execPath: '/usr/local/bin/electron' })
    emitApp('activate')
    expect(world.launches).toEqual([])
  })
})
