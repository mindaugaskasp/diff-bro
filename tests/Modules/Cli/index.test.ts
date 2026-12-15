import { PassThrough } from 'node:stream'
import { afterEach, describe, expect, it } from 'vitest'
import { type CliModule, startCli } from '../../../src/Modules/Cli/index'

type Stdio = 'stdin' | 'stderr'

const restores: (() => void)[] = []

afterEach(() => {
  for (const restore of restores.splice(0).toReversed()) restore()
})

// The prompt reads this process's own terminal; each test lends it one.
function lendStdio(name: Stdio, stream: PassThrough): void {
  const previous = Object.getOwnPropertyDescriptor(process, name)
  Object.defineProperty(process, name, { configurable: true, value: stream })
  restores.push(() => {
    if (previous) Object.defineProperty(process, name, previous)
  })
}

function lentTerminal(): PassThrough {
  const input = Object.assign(new PassThrough(), { isTTY: true })
  const output = Object.assign(new PassThrough(), { isTTY: true, columns: 80 })
  output.resume()
  lendStdio('stdin', input)
  lendStdio('stderr', output)
  return input
}

const cli = (): CliModule =>
  startCli({
    translate: (key) => key,
    splitRevision: () => null,
    syntaxes: ['json', 'sql'],
    shimPlace: () => ({ home: '/nowhere', platform: 'linux' }),
    isInstallConfirmed: () => Promise.resolve(false)
  })

const nextTurn = (): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, 10)
  })

async function typeLines(input: PassThrough, lines: readonly string[]): Promise<void> {
  for (const line of lines) {
    await nextTurn()
    input.write(`${line}\n`)
  }
}

describe('the terminal prompt', () => {
  it('takes a piped body whole, without asking', async () => {
    const piped = new PassThrough()
    lendStdio('stdin', piped)
    piped.end('select 1\n')
    const draft = await cli().askForDraft({ name: 'Fix', syntax: 'sql' }, () => null)
    expect(draft).toEqual({ name: 'Fix', language: 'sql', content: 'select 1', tags: ['cli'] })
  })

  it('asks a terminal for the name, reading the library only to complete it', async () => {
    const input = lentTerminal()
    const reads: string[] = []
    const storeText = (): string => {
      reads.push('store')
      return JSON.stringify({ entries: [{ name: 'Deploy' }] })
    }
    const asked = cli().askForDraft({ syntax: 'sql', tag: ['db'] }, storeText)
    await typeLines(input, ['Fix', 'select 1', ':wq'])
    expect(await asked).toEqual({
      name: 'Fix',
      language: 'sql',
      content: 'select 1',
      tags: ['cli', 'db']
    })
    expect(reads).toEqual(['store'])
  })
})

describe('the line printed once a draft is away', () => {
  it('names the draft it handed over', () => {
    const line = cli().handoffLine({ name: 'Fix', language: 'sql', content: 'a\nb', tags: ['cli'] })
    expect(line).toContain('cliPrompt.handedOver')
    expect(line).toContain('Fix')
  })
})
