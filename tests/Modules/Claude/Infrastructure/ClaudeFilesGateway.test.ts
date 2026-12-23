import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { ClaudeFilesGateway } from '../../../../src/Modules/Claude/Infrastructure/ClaudeFilesGateway'
import { claudePathsOf } from '../../../../src/Modules/Claude/Infrastructure/claudePathsOf'

let root = ''
let files = new ClaudeFilesGateway(() => claudePathsOf(root))

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'diffbro-claude-files-'))
  files = new ClaudeFilesGateway(() => claudePathsOf(root))
})

afterEach(() => {
  rmSync(root, { force: true, recursive: true })
})

describe('ClaudeFilesGateway', () => {
  it('reads a missing or corrupt grant as none', () => {
    expect(files.grantRecord()).toBeNull()
    writeFileSync(join(root, 'claude-grant.json'), '{ nope')
    expect(files.grantRecord()).toBeNull()
  })

  it('keeps the grant whole, for its owner only, and leaves nothing beside it', () => {
    files.keepGrantRecord({ enabled: true, at: 1 })
    expect(files.grantRecord()).toEqual({ enabled: true, at: 1 })
    expect(readdirSync(root)).toEqual(['claude-grant.json'])
    if (process.platform !== 'win32') {
      expect(statSync(join(root, 'claude-grant.json')).mode & 0o777).toBe(0o600)
    }
  })

  it('logs each call under the names the file has always had', () => {
    files.logActivity({ when: 1, tool: 'list_snippets', touched: null })
    files.logActivity({ when: 2, tool: 'get_snippet', touched: 'Fix' })
    expect(files.activity()).toEqual([
      { when: 2, tool: 'get_snippet', touched: 'Fix' },
      { when: 1, tool: 'list_snippets', touched: null }
    ])
    files.clearActivity()
    expect(files.activity()).toEqual([])
  })

  it('trims a long log as it is appended to, with nobody reading it', () => {
    const path = join(root, 'claude-activity.jsonl')
    const line = `${JSON.stringify({ at: 1, tool: 'list_snippets'.repeat(40), item: null })}\n`
    writeFileSync(path, line.repeat(600))
    files.logActivity({ when: 2, tool: 'get_snippet', touched: 'Fix' })
    const lines = readFileSync(path, 'utf8').trimEnd().split('\n')
    expect([lines.length, lines.at(-1)]).toEqual([
      200,
      JSON.stringify({ at: 2, tool: 'get_snippet', item: 'Fix' })
    ])
  })

  it('skips a logged line that is not an entry', () => {
    writeFileSync(join(root, 'claude-activity.jsonl'), '42\n{"at":1,"tool":"a","item":null}\n')
    expect(files.activity()).toEqual([{ when: 1, tool: 'a', touched: null }])
  })

  it('asks for its place each time, so a profile that moves is followed', () => {
    files.logActivity({ when: 1, tool: 'a', touched: null })
    const first = root
    root = mkdtempSync(join(tmpdir(), 'diffbro-claude-files-'))
    expect(files.activity()).toEqual([])
    rmSync(first, { force: true, recursive: true })
  })
})
