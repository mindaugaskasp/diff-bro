import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, posix } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { ClaudeAppsGateway } from '../../../../src/Modules/Claude/Infrastructure/ClaudeAppsGateway'

// Every path here is under a home made for the test: the gateway is told
// where home is, and never asks the machine.
let home = ''
const ran: unknown[][] = []

const gatewayOn = (platform: string): ClaudeAppsGateway =>
  new ClaudeAppsGateway({
    machine: () => ({ home, platform }),
    environment: () => ({ PATH: '/bin' }),
    runProgram: (...given): Promise<void> => {
      ran.push(given)
      return Promise.resolve()
    }
  })

const desktopFolder = (): string => join(home, 'Library', 'Application Support', 'Claude')
const desktopConfig = (): string => join(desktopFolder(), 'claude_desktop_config.json')

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), 'diffbro-claude-home-'))
  ran.length = 0
})

afterEach(() => {
  rmSync(home, { force: true, recursive: true })
})

describe('ClaudeAppsGateway', () => {
  it('finds the CLI where the installer puts it, in the home it was given', () => {
    mkdirSync(join(home, '.local', 'bin'), { recursive: true })
    writeFileSync(join(home, '.local', 'bin', 'claude'), '')
    expect(gatewayOn('linux').cliPath()).toBe(posix.join(home, '.local', 'bin', 'claude'))
  })

  it('finds no CLI where none is installed', () => {
    expect(gatewayOn('win32').cliPath()).toBeNull()
  })

  it('reads the config of Claude Code from the home it was given', () => {
    expect(gatewayOn('linux').codeConfigText()).toEqual({ text: null })
    writeFileSync(join(home, '.claude.json'), '{}')
    expect(gatewayOn('linux').codeConfigText()).toEqual({ text: '{}' })
  })

  it('knows no Claude Desktop where it does not ship', () => {
    const linux = gatewayOn('linux')
    expect(linux.isDesktopInstalled()).toBeNull()
    expect(linux.desktopConfigText()).toBe('unreadable')
    linux.keepDesktopConfig('{}', null)
    expect(existsSync(join(home, 'Library'))).toBe(false)
  })

  it('says whether Claude Desktop is installed by its folder', () => {
    expect(gatewayOn('darwin').isDesktopInstalled()).toBe(false)
    mkdirSync(desktopFolder(), { recursive: true })
    expect(gatewayOn('darwin').isDesktopInstalled()).toBe(true)
    expect(gatewayOn('darwin').desktopConfigText()).toEqual({ text: null })
  })

  it('writes the config whole, keeping the one before beside it', () => {
    mkdirSync(desktopFolder(), { recursive: true })
    gatewayOn('darwin').keepDesktopConfig('{"first":1}', null)
    expect(existsSync(`${desktopConfig()}.diffbro-backup`)).toBe(false)
    gatewayOn('darwin').keepDesktopConfig('{"second":2}', '{"first":1}')
    expect(readFileSync(desktopConfig(), 'utf8')).toBe('{"second":2}')
    expect(readFileSync(`${desktopConfig()}.diffbro-backup`, 'utf8')).toBe('{"first":1}')
    expect(existsSync(`${desktopConfig()}.tmp`)).toBe(false)
  })

  it('runs the CLI from home, with a time limit and no extra traffic', async () => {
    await gatewayOn('linux').runCli('/bin/claude', ['mcp', 'remove'])
    expect(ran).toEqual([
      [
        '/bin/claude',
        ['mcp', 'remove'],
        {
          cwd: home,
          timeout: 20_000,
          env: {
            PATH: '/bin',
            CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1',
            DISABLE_AUTOUPDATER: '1'
          }
        }
      ]
    ])
  })
})
