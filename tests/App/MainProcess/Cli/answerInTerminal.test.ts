import { afterEach, describe, expect, it, vi } from 'vitest'

const exits = vi.hoisted((): number[] => [])

vi.mock('electron', () => ({
  app: {
    isPackaged: true,
    exit: (code: number): void => {
      exits.push(code)
    }
  }
}))
vi.mock('../../../../src/App/MainProcess/Cli/cli', async () => {
  const { startCli } = await import('../../../../src/Modules/Cli/index')
  const cli = startCli({
    translate: (key) => key,
    splitRevision: () => null,
    syntaxes: [],
    shimPlace: () => ({ exePath: '', home: '', entryPath: null, platform: 'linux' }),
    isInstallConfirmed: async () => Promise.resolve(false)
  })
  return { CLI: cli }
})

const { answerInTerminal } = await import('../../../../src/App/MainProcess/Cli/answerInTerminal')

const argv = process.argv

afterEach(() => {
  process.argv = argv
  exits.length = 0
  vi.restoreAllMocks()
})

describe('answerInTerminal, packaged', () => {
  it('reads every word after the executable as the launch: a lone path is a file to open', () => {
    process.argv = ['/Applications/Diff Bro', './notes.txt']
    answerInTerminal({ command: null, error: 'Unknown command: ./notes.txt' })
    expect(exits).toEqual([])
  })

  it('answers a malformed command on stderr and exits 1', () => {
    const written: string[] = []
    vi.spyOn(process.stderr, 'write').mockImplementation((text) => {
      written.push(String(text))
      return true
    })
    process.argv = ['/Applications/Diff Bro', 'frobnicate']
    answerInTerminal({ command: null, error: 'Unknown command: frobnicate' })
    expect(exits).toEqual([1])
    expect(written.join('')).toMatch(/^Unknown command: frobnicate\n\n/)
  })

  it('lets a launch with nothing wrong through', () => {
    answerInTerminal({ command: null, error: null })
    answerInTerminal({ command: null, error: '' })
    expect(exits).toEqual([])
  })
})
