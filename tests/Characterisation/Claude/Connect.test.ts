import { appendFileSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  ACTIVITY_SHOWN,
  type Logged,
  MAX_CONFIG_BYTES,
  activityAt,
  bundlePathOf,
  clearActivityAt,
  cliCandidates,
  codeAddArgs,
  codeRemoveArgs,
  configTextAt,
  desktopConfigPath,
  entryStatus,
  forwardedLaunches,
  keepActivity,
  mergedDesktopConfig,
  serverEntryOf,
  setupFor
} from './connectSubject'

const APP = '/Applications/Diff Bro.app/Contents/MacOS/Diff Bro'
const packaged = setupFor(APP, null)

let root = ''

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'diffbro-claude-connect-'))
})

afterEach(() => {
  vi.useRealTimers()
  rmSync(root, { force: true, recursive: true })
})

describe('how a Claude app is told to start the server', () => {
  // The app binary, never the PATH shim: on Windows the shim drops stdio.
  it('is the app binary with the mcp verb, and the app directory before it when unpackaged', () => {
    expect(packaged).toMatchObject({ command: APP, args: ['mcp'] })
    expect(setupFor('/e/electron', '/repo')).toMatchObject({
      command: '/e/electron',
      args: ['/repo', 'mcp']
    })
  })

  it('is one line for Claude Code, registered for every session, each word quoted', () => {
    expect(packaged.cli).toBe(`claude mcp add --scope user diffbro -- "${APP}" "mcp"`)
    expect(setupFor(String.raw`C:\Program Files\Diff "Bro".exe`, null).cli).toBe(
      String.raw`claude mcp add --scope user diffbro -- "C:\\Program Files\\Diff \"Bro\".exe" "mcp"`
    )
  })

  it('is a block for Claude Desktop that holds only this server', () => {
    expect(JSON.parse(packaged.desktopJson)).toEqual({
      mcpServers: { diffbro: { command: APP, args: ['mcp'] } }
    })
  })

  it('reaches Claude Code as arguments, never as a line a shell reads', () => {
    expect(codeAddArgs(setupFor('/x y/$(id)', '/repo'))).toEqual([
      'mcp',
      'add',
      '--scope',
      'user',
      'diffbro',
      '--',
      '/x y/$(id)',
      '/repo',
      'mcp'
    ])
    expect(codeRemoveArgs()).toEqual(['mcp', 'remove', '--scope', 'user', 'diffbro'])
  })
})

describe('where the Claude apps are looked for', () => {
  // Fixed install locations: an app started from the Dock has no shell PATH.
  it('is where the installers put the CLI, the copy of the user first, never PATH', () => {
    expect(cliCandidates({ home: '/Users/me', platform: 'darwin' })).toEqual([
      '/Users/me/.local/bin/claude',
      '/Users/me/.claude/local/claude',
      '/opt/homebrew/bin/claude',
      '/usr/local/bin/claude'
    ])
    expect(cliCandidates({ home: '/home/me', platform: 'linux' })).toEqual([
      '/home/me/.local/bin/claude',
      '/home/me/.claude/local/claude',
      '/usr/local/bin/claude'
    ])
    expect(cliCandidates({ home: String.raw`C:\Users\me`, platform: 'win32' })).toEqual([
      String.raw`C:\Users\me\.local\bin\claude.exe`
    ])
  })

  it('is the config Claude Desktop reads, and nowhere on Linux, where it does not ship', () => {
    expect(desktopConfigPath({ home: '/Users/me', platform: 'darwin' })).toBe(
      '/Users/me/Library/Application Support/Claude/claude_desktop_config.json'
    )
    expect(desktopConfigPath({ home: String.raw`C:\Users\me`, platform: 'win32' })).toBe(
      String.raw`C:\Users\me\AppData\Roaming\Claude\claude_desktop_config.json`
    )
    expect(
      desktopConfigPath({
        home: String.raw`C:\Users\me`,
        platform: 'win32',
        roaming: String.raw`D:\Roam`
      })
    ).toBe(String.raw`D:\Roam\Claude\claude_desktop_config.json`)
    expect(desktopConfigPath({ home: '/home/me', platform: 'linux' })).toBeNull()
  })
})

describe('a Claude config, read to see whether this app is in it', () => {
  it.each([[null], [''], ['{ nope'], ['[]'], ['{}'], ['null'], ['{"mcpServers":7}']])(
    'has no entry to trust when it is %j',
    (text) => {
      expect(serverEntryOf(text)).toBeNull()
    }
  )

  it.each([
    ['{"mcpServers":{"diffbro":{"command":7}}}'],
    ['{"mcpServers":{"diffbro":["x"]}}'],
    ['{"mcpServers":{"diffbro":null}}'],
    ['{"mcpServers":{"other":{"command":"x"}}}']
  ])('has no entry to trust in %s', (text) => {
    expect(serverEntryOf(text)).toBeNull()
  })

  it('has the entry, with no arguments when they are not a list', () => {
    expect(serverEntryOf(packaged.desktopJson)).toEqual({ command: APP, args: ['mcp'] })
    expect(serverEntryOf('{"mcpServers":{"diffbro":{"command":"x","args":"mcp"}}}')).toEqual({
      command: 'x',
      args: []
    })
  })

  it('says whether the entry starts this copy of the app, another, or is not there', () => {
    expect(entryStatus(null, packaged)).toBe('absent')
    expect(entryStatus({ command: APP, args: ['mcp'] }, packaged)).toBe('current')
    expect(entryStatus({ command: '/old/Diff Bro', args: ['mcp'] }, packaged)).toBe('stale')
    expect(entryStatus({ command: APP, args: ['mcp', 'extra'] }, packaged)).toBe('stale')
    expect(entryStatus({ command: APP, args: [] }, packaged)).toBe('stale')
    expect(entryStatus({ command: APP, args: ['MCP'] }, packaged)).toBe('stale')
  })

  it('is not read at all past eight mebibytes, and a missing file is no text', () => {
    const path = join(root, 'config.json')
    expect(configTextAt(path)).toEqual({ text: null })
    writeFileSync(path, '{"a":1}')
    expect(configTextAt(path)).toEqual({ text: '{"a":1}' })
    writeFileSync(path, Buffer.alloc(MAX_CONFIG_BYTES + 1, 0x20))
    expect(configTextAt(path)).toEqual({ error: 'unreadable-config' })
    expect(configTextAt(root)).toEqual({ error: 'unreadable-config' })
    expect(MAX_CONFIG_BYTES).toBe(8 * 1024 * 1024)
  })
})

describe('the config of Claude Desktop, with this app merged in', () => {
  // A file that did not parse is never written over.
  it.each([
    ['{ nope'],
    ['[1,2]'],
    ['"text"'],
    ['null'],
    ['7'],
    ['{"mcpServers":[]}'],
    ['{"mcpServers":"x"}']
  ])('is refused when the file holds %s', (text) => {
    expect(mergedDesktopConfig(text, packaged)).toEqual({ error: 'unreadable-config' })
  })

  it('keeps every other key and every other server', () => {
    const before = { theme: 'dark', mcpServers: { other: { command: 'x' } } }
    const merged = mergedDesktopConfig(JSON.stringify(before), packaged)
    expect('text' in merged ? JSON.parse(merged.text) : null).toEqual({
      theme: 'dark',
      mcpServers: { other: { command: 'x' }, diffbro: { command: APP, args: ['mcp'] } }
    })
  })

  it('starts a config when there is none, and replaces an entry for an older copy', () => {
    const started = mergedDesktopConfig(null, packaged)
    expect('text' in started ? started.text : '').toBe(`${packaged.desktopJson}\n`)
    const stale = '{"mcpServers":{"diffbro":{"command":"/old","args":["x"],"env":{"A":"1"}}}}'
    const replaced = mergedDesktopConfig(stale, packaged)
    expect('text' in replaced ? JSON.parse(replaced.text) : null).toEqual({
      mcpServers: { diffbro: { command: APP, args: ['mcp'] } }
    })
  })
})

describe('the window-less server, re-opened by macOS as if it were the app', () => {
  it('knows the bundle it lives in, and that a bare binary lives in none', () => {
    expect(bundlePathOf(APP)).toBe('/Applications/Diff Bro.app')
    expect(bundlePathOf('/a/One.app/Contents/Frameworks/Two.app/Contents/MacOS/Two')).toBe(
      '/a/One.app/Contents/Frameworks/Two.app'
    )
    expect(bundlePathOf('/usr/local/bin/diffbro')).toBeNull()
    expect(bundlePathOf('/x/Diff Bro.app/Contents/MacOS/a/b')).toBeNull()
  })

  it('does nothing outside an app bundle', () => {
    const launches = forwardedLaunches('/usr/local/bin/electron')
    launches.activate()
    expect(launches.started).toEqual([])
  })

  // The launch is passed on to a separate app, and the server goes back to the background.
  it('starts the app itself when re-opened, and hides again', () => {
    const launches = forwardedLaunches(APP)
    launches.activate()
    expect(launches.started).toEqual([
      ['/usr/bin/open', ['-n', '-a', '/Applications/Diff Bro.app']]
    ])
    expect(launches.dockHides).toBe(1)
  })

  it('hands files opened with the app over as one launch, and only those paths', () => {
    vi.useFakeTimers()
    const launches = forwardedLaunches(APP)
    expect(launches.openFile('/tmp/a b.txt').isDefaultPrevented).toBe(true)
    launches.openFile('/tmp/c.txt')
    expect(launches.started).toEqual([])
    vi.advanceTimersByTime(150)
    expect(launches.started).toEqual([
      [
        '/usr/bin/open',
        ['-n', '-a', '/Applications/Diff Bro.app', '--args', '/tmp/a b.txt', '/tmp/c.txt']
      ]
    ])
  })
})

const logEntry = (when: number): Logged => ({
  when,
  tool: 'get_snippet',
  touched: `name ${String(when)}`
})

describe('the log of what Claude did', () => {
  it('reads newest first, skips a torn line, and is nothing when there is no file', () => {
    const path = join(root, 'activity.jsonl')
    expect(activityAt(path)).toEqual([])
    keepActivity(path, logEntry(1))
    appendFileSync(path, '{"at":2,"tool":"torn\n\n')
    keepActivity(path, logEntry(3))
    expect(activityAt(path)).toEqual([logEntry(3), logEntry(1)])
  })

  it('shows the last two hundred, and trims a long file down to them', () => {
    const path = join(root, 'activity.jsonl')
    for (let when = 0; when < ACTIVITY_SHOWN + 5; when += 1) keepActivity(path, logEntry(when))
    const small = statSync(path).size
    expect(activityAt(path)).toHaveLength(200)
    expect(activityAt(path)[0]).toEqual(logEntry(ACTIVITY_SHOWN + 4))
    expect(statSync(path).size).toBe(small)
    keepActivity(path, { when: 9999, tool: 'x', touched: 'y'.repeat(300 * 1024) })
    expect(activityAt(path)).toHaveLength(200)
    keepActivity(path, logEntry(10_000))
    expect(activityAt(path)[0]).toEqual(logEntry(10_000))
    expect(statSync(path).size).toBeGreaterThan(256 * 1024)
  })

  it('is readable only by its owner, and gone once cleared', () => {
    const path = join(root, 'activity.jsonl')
    keepActivity(path, logEntry(1))
    if (process.platform !== 'win32') expect(statSync(path).mode & 0o777).toBe(0o600)
    clearActivityAt(path)
    clearActivityAt(path)
    expect(activityAt(path)).toEqual([])
  })
})
