import { PassThrough } from 'node:stream'
import { describe, expect, it } from 'vitest'
import { TerminalReaderGateway } from '../../../../src/Modules/Cli/Infrastructure/TerminalReaderGateway'

function terminal(environment: Record<string, string> = {}): {
  reader: TerminalReaderGateway
  input: PassThrough
} {
  const input = Object.assign(new PassThrough(), { isTTY: true })
  const output = Object.assign(new PassThrough(), { isTTY: true, columns: 120 })
  output.resume()
  return {
    reader: new TerminalReaderGateway({ names: () => ['Deploy'], input, output, environment }),
    input
  }
}

describe('TerminalReaderGateway', () => {
  it('takes its colour from the environment it was given, not the process', () => {
    expect(terminal().reader.term).toEqual({ isColoured: true, width: 120 })
    expect(terminal({ NO_COLOR: '1' }).reader.term).toEqual({ isColoured: false, width: 120 })
  })

  it('closes without ever having asked', () => {
    const { reader } = terminal()
    reader.close()
    expect(reader.isTerminal).toBe(true)
  })

  it('answers a line of text that arrives whole', async () => {
    const { reader, input } = terminal()
    const answer = reader.ask('name > ')
    input.write('typed\n')
    expect(await answer).toBe('typed')
    reader.close()
  })

  it('reads a pipe that carries text chunks as well as bytes', async () => {
    const input = new PassThrough({ encoding: 'utf8' })
    const reader = new TerminalReaderGateway({
      names: (): string[] => [],
      input,
      output: new PassThrough(),
      environment: {}
    })
    const whole = reader.wholeInput()
    input.write('one\n')
    input.end('two')
    expect(await whole).toBe('one\ntwo')
  })
})
