import { PassThrough } from 'node:stream'
import { describe, expect, it } from 'vitest'
import { type TerminalIo, terminalIo } from './ioSubject'

const NAMES = ['Deploy — prod', 'Deploy — dev', 'Sendbird stuff']
const CTRL_C = String.fromCodePoint(3)

interface Terminal {
  readonly reader: TerminalIo
  readonly input: PassThrough
  readonly reads: () => number
}

function terminal(names: readonly string[] = NAMES): Terminal {
  const input = new PassThrough()
  const output = new PassThrough()
  Object.assign(input, { isTTY: true })
  Object.assign(output, { isTTY: true, columns: 100 })
  output.resume()
  let reads = 0
  const reader = terminalIo({
    names: () => {
      reads += 1
      return [...names]
    },
    input,
    output
  })
  return { reader, input, reads: () => reads }
}

const tick = (): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, 1)
  })

async function typeInto(input: PassThrough, keys: readonly string[]): Promise<void> {
  for (const key of keys) {
    input.write(key)
    await tick()
  }
}

async function answerTo(
  opened: Terminal,
  keys: readonly string[],
  isCompleting = false
): Promise<string | null> {
  const answer = opened.reader.ask('', isCompleting)
  await typeInto(opened.input, keys)
  return answer
}

describe('a terminal the conversation reads from', () => {
  // The sync reader this replaced could not be interrupted at all.
  it('answers Ctrl+C as giving up, and every question after it too', async () => {
    const opened = terminal()
    expect(await answerTo(opened, ['a', 'b', CTRL_C])).toBeNull()
    expect(await opened.reader.ask('again')).toBeNull()
    opened.reader.close()
  })

  it('answers a question still open when the reader closes as giving up', async () => {
    const opened = terminal()
    const answer = opened.reader.ask('')
    await tick()
    opened.reader.close()
    expect(await answer).toBeNull()
  })

  it('reads its library only when asked whether there is one, and only once', () => {
    const opened = terminal()
    expect(opened.reads()).toBe(0)
    expect(opened.reader.hasNames()).toBe(true)
    expect(opened.reader.hasNames()).toBe(true)
    expect(opened.reads()).toBe(1)
    expect(terminal([]).reader.hasNames()).toBe(false)
    opened.reader.close()
  })

  it('completes a name as far as every match agrees, or in full, or not at all', async () => {
    const shared = terminal()
    expect(await answerTo(shared, ['D', 'e', 'p', '\t', '\n'], true)).toBe('Deploy — ')
    shared.reader.close()
    const single = terminal()
    expect(await answerTo(single, ['s', 'e', 'n', '\t', '\n'], true)).toBe('Sendbird stuff')
    single.reader.close()
    const none = terminal()
    expect(await answerTo(none, ['z', 'z', '\t', '\n'], true)).toBe('zz')
    none.reader.close()
  })

  // A completer left in place ate every tab typed into a snippet body.
  it('keeps a typed tab in any question that did not ask to complete', async () => {
    const opened = terminal()
    expect(await answerTo(opened, ['a', '\t', 'b', '\n'])).toBe('a\tb')
    await answerTo(opened, ['D', 'e', 'p', '\t', '\n'], true)
    expect(await answerTo(opened, ['\t', 'i', 'n', '\n'])).toBe('\tin')
    opened.reader.close()
  })

  it('reports whether it is a terminal, and how wide', () => {
    const opened = terminal()
    expect(opened.reader.isTerminal).toBe(true)
    expect(opened.reader.term).toEqual({ isColoured: !process.env['NO_COLOR'], width: 100 })
    opened.reader.close()
    const piped = terminalIo({ input: new PassThrough(), output: new PassThrough() })
    expect(piped.isTerminal).toBe(false)
    expect(piped.hasNames()).toBe(false)
  })
})

describe('a pipe the conversation reads from', () => {
  // Decoded chunk by chunk, a character split across two reads became U+FFFD.
  it('reads the whole input, decoded whole, less one trailing newline', async () => {
    const input = new PassThrough()
    const reader = terminalIo({ input, output: new PassThrough() })
    const whole = reader.wholeInput()
    const bytes = Buffer.from('one\nRūta 🙂\n\n')
    input.write(bytes.subarray(0, 2))
    input.write(bytes.subarray(2, 7))
    input.end(bytes.subarray(7))
    expect(await whole).toBe('one\nRūta 🙂\n')
  })

  it('writes what it shows to the output it was given', () => {
    const output = new PassThrough()
    const reader = terminalIo({ input: new PassThrough(), output })
    reader.show('question')
    expect(String(output.read())).toBe('question')
  })
})
