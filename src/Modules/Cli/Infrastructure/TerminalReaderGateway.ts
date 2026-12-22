import { type Interface, createInterface } from 'node:readline/promises'
import type { Reader } from '../Application/Ports/Reader'
import { matchingNames } from '../Domain/Completion/matchingNames'
import type { Term } from '../Domain/Terminal/Term'
import { termOf } from '../Domain/Terminal/termOf'
import type { Streams } from './Streams'

function bytesOf(chunk: string | Buffer): Buffer {
  return typeof chunk === 'string' ? Buffer.from(chunk, 'utf8') : chunk
}

// readline, not a synchronous read of stdin: that one blocked the thread
// Electron posts SIGINT to, so Ctrl+C at a prompt hung until the process was killed.
export class TerminalReaderGateway implements Reader {
  public readonly isTerminal: boolean
  public readonly term: Term
  private lines: Interface | null = null
  private isCancelled = false
  private library: string[] | null = null
  // Closing alone leaves a pending question unsettled; aborting rejects it.
  private readonly stop = new AbortController()

  public constructor(private readonly streams: Streams) {
    this.isTerminal = streams.input.isTTY === true
    this.term = termOf(streams.environment, streams.output)
  }

  public hasNames(): boolean {
    return this.names().length > 0
  }

  public async ask(question: string, isCompleting = false): Promise<string | null> {
    if (this.isGivenUp()) return null
    const lines = this.lineReader()
    // Installed per question and removed after: readline inserts a typed Tab
    // only when there is no completer at all, so one left in place ate every
    // tab typed into a snippet body.
    Object.assign(lines, { completer: isCompleting ? this.completer() : undefined })
    try {
      const answer = await this.answerTo(lines, question)
      return this.isGivenUp() ? null : answer
    } finally {
      Object.assign(lines, { completer: undefined })
    }
  }

  // Decoded whole: a character split across two reads became U+FFFD, and the
  // mojibake was saved silently.
  public async wholeInput(): Promise<string> {
    const chunks: Buffer[] = []
    for await (const chunk of this.streams.input) chunks.push(bytesOf(chunk))
    return Buffer.concat(chunks).toString('utf8').replace(/\n$/, '')
  }

  // Questions go to stderr, so a redirect captures the confirmation alone.
  public show(text: string): void {
    this.streams.output.write(text)
  }

  public close(): void {
    this.lines?.close()
  }

  // Ctrl+C lands while a question is open.
  private isGivenUp(): boolean {
    return this.isCancelled
  }

  private names(): string[] {
    this.library ??= this.streams.names()
    return this.library
  }

  // The hits are answered, not called back: readline/promises awaits its completer.
  private completer(): (line: string) => [string[], string] {
    const names = this.names()
    return (line) => [matchingNames(line, names), line]
  }

  // Raced against close as well, because a question still open when the
  // interface closes under it never settles.
  private async answerTo(lines: Interface, question: string): Promise<string | null> {
    return Promise.race([
      lines.question(question, { signal: this.stop.signal }).catch(() => null),
      new Promise<null>((resolve) => {
        lines.once('close', () => {
          resolve(null)
        })
      })
    ])
  }

  // Built on the first question, never up front: an interface made for a piped
  // run consumes stdin from under the whole-input read and keeps the process alive.
  private lineReader(): Interface {
    if (this.lines) return this.lines
    const { input, output } = this.streams
    const lines = createInterface({ input, output, terminal: true })
    lines.on('SIGINT', () => {
      this.isCancelled = true
      this.stop.abort()
      lines.close()
    })
    this.lines = lines
    return lines
  }
}
